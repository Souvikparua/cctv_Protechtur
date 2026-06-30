// lib/order-reallocation.ts
// Reallocates an order to the next nearest dealer when the current dealer declines or
// times out. Extracted from app/api/reallocate-order/route.ts so it can be called
// in-process (no fragile server-side fetch through nginx — see lib/order-allocation.ts).
import { getPool } from '@/lib/db';
import { updateOrderNumberForDealer } from '@/lib/order-numbering';

export interface ReallocationParams {
  orderId: number | string;
  previousDealerId?: number | string | null;
  previousSequence?: number | null;
}

export interface ReallocationResult {
  success: boolean;
  reallocated?: boolean;
  escalated_to_admin?: boolean;
  error?: string;
  message?: string;
  request_id?: number;
  dealer_id?: number;
  dealer_name?: string;
  distance_km?: number;
  sequence?: number;
  response_deadline?: Date;
  dealers_tried?: number;
  /** HTTP status for the thin route wrapper; internal callers can ignore it. */
  statusCode?: number;
}

/**
 * Reallocate an order to the next nearest dealer in the same service area that still has
 * the products in stock. Escalates to admin when max attempts are reached or no dealer
 * remains. Throws on unexpected DB errors (callers decide how to handle).
 */
export async function reallocateOrder({
  orderId,
  previousDealerId,
  previousSequence,
}: ReallocationParams): Promise<ReallocationResult> {
  const pool = getPool();

  console.log(`🔄 Reallocating order ${orderId} after dealer ${previousDealerId || 'unknown'} declined`);

  // Get order details and items
  const orderResult = await pool.query(`
    SELECT o.*,
      array_agg(oi.product_id) FILTER (WHERE oi.product_id IS NOT NULL) as product_ids,
      array_agg(oi.item_name) FILTER (WHERE oi.item_type = 'Product') as product_names,
      array_agg(oi.quantity) FILTER (WHERE oi.item_type = 'Product') as quantities
    FROM orders o
    LEFT JOIN order_items oi ON o.order_id = oi.order_id
    WHERE o.order_id = $1
    GROUP BY o.order_id
  `, [orderId]);

  if (orderResult.rows.length === 0) {
    return { success: false, error: 'Order not found', statusCode: 404 };
  }

  const order = orderResult.rows[0];
  const customerPincode = order.customer_pincode || order.pincode || '';
  // Exact map-pinned customer coordinates (NULL when not provided / column absent);
  // distance falls back to the pincode_master centroid below.
  const customerLatitude = order.customer_latitude != null ? Number(order.customer_latitude) : null;
  const customerLongitude = order.customer_longitude != null ? Number(order.customer_longitude) : null;

  // Get already contacted dealers
  const contactedDealersResult = await pool.query(`
    SELECT dealer_id FROM dealer_order_requests WHERE order_id = $1
  `, [orderId]);

  const contactedDealerIds = contactedDealersResult.rows.map(r => r.dealer_id);

  // Get timeout setting
  const settingsResult = await pool.query(`
    SELECT setting_value FROM order_allocation_settings
    WHERE setting_key = 'dealer_response_timeout_hours'
  `);
  const timeoutHours = parseInt(settingsResult.rows[0]?.setting_value || '6');

  // Get max dealer attempts
  const maxAttemptsResult = await pool.query(`
    SELECT setting_value FROM order_allocation_settings
    WHERE setting_key = 'max_dealer_attempts'
  `);
  const maxAttempts = parseInt(maxAttemptsResult.rows[0]?.setting_value || '3');

  // Check if we've exceeded max attempts
  const nextSequence = (previousSequence || 0) + 1;
  if (nextSequence > maxAttempts) {
    // Escalate to admin
    await pool.query(`
      UPDATE orders
      SET status = 'Pending Admin Review',
          assigned_dealer_id = NULL
      WHERE order_id = $1
    `, [orderId]);

    await pool.query(`
      INSERT INTO order_status_history (order_id, status, remarks, created_at)
      VALUES ($1, 'Pending Admin Review', 'Maximum dealer attempts reached - escalated to admin', CURRENT_TIMESTAMP)
    `, [orderId]);

    await pool.query(`
      INSERT INTO order_allocation_log (order_id, log_type, message, details)
      VALUES ($1, 'escalated_to_admin', 'Maximum dealer attempts reached - sent to admin', $2)
    `, [orderId, JSON.stringify({
      dealers_tried: contactedDealerIds.length,
      max_attempts: maxAttempts
    })]);

    console.log(`⚠️ Order ${orderId} escalated to admin after ${contactedDealerIds.length} attempts`);

    return {
      success: true,
      reallocated: false,
      escalated_to_admin: true,
      message: 'Maximum dealer attempts reached. Order sent to admin panel.',
      dealers_tried: contactedDealerIds.length
    };
  }

  // Find next nearest dealer with required inventory
  // Check dealer_inventory to ensure dealer has all products with quantity_available > 0

  // Count how many unique products are in the order (for logging only)
  const uniqueProductIds = (order.product_ids || []).filter((id: any) => id !== null);
  const requiredProductCount = uniqueProductIds.length;

  // Aggregate required quantity per product MODEL. We match dealer stock by model_number
  // (via dealer_products) — NOT by order_items.product_id, which can reference a different
  // catalog than dealer_inventory and would never match. Mirrors lib/order-allocation.ts.
  const rawProductNames = order.product_names || [];
  const rawProductQuantities = order.quantities || [];
  const requiredQuantityByModel = new Map<string, number>();
  rawProductNames.forEach((name: any, idx: number) => {
    if (name === null || name === undefined) return;
    const match = String(name).match(/^([^(]+)/);
    const model = match ? match[1].trim() : String(name).trim();
    const qty = parseInt(rawProductQuantities[idx], 10) || 1;
    requiredQuantityByModel.set(model, (requiredQuantityByModel.get(model) || 0) + qty);
  });
  const stockModelNumbers = Array.from(requiredQuantityByModel.keys());
  const stockRequiredQuantities = stockModelNumbers.map((m) => requiredQuantityByModel.get(m) as number);
  const distinctModelCount = stockModelNumbers.length;

  console.log(`📦 Checking inventory for ${requiredProductCount} product(s):`, uniqueProductIds);
  console.log(`🔍 Excluding dealers already contacted:`, contactedDealerIds);

  // Find next nearest active dealer in the SAME service area who has EVERY ordered product
  // in stock with sufficient quantity (>= ordered qty). A dealer is in the service area if
  // the customer's pincode matches their service_pin OR pincode OR serviceable_pincodes.
  // Dealers without enough stock are filtered out, so the next nearest qualifying dealer is
  // selected automatically.
  const nextDealersResult = await pool.query(`
    SELECT
      d.dealer_id, d.business_name, d.unique_dealer_id,
      d.service_pin, d.latitude, d.longitude,
      CASE
        WHEN d.latitude IS NOT NULL AND COALESCE($6::NUMERIC, pm.latitude) IS NOT NULL THEN
          ROUND((6371 * acos(LEAST(1,
            cos(radians(COALESCE($6::NUMERIC, pm.latitude))) * cos(radians(d.latitude::NUMERIC)) *
            cos(radians(d.longitude::NUMERIC) - radians(COALESCE($7::NUMERIC, pm.longitude))) +
            sin(radians(COALESCE($6::NUMERIC, pm.latitude))) * sin(radians(d.latitude::NUMERIC))
          )))::NUMERIC, 2)
        ELSE 9999
      END AS distance_km,
      (
        SELECT COUNT(*)
        FROM unnest($3::TEXT[], $5::INTEGER[]) AS req(model, qty)
        WHERE (
          SELECT COALESCE(SUM(di.quantity_available), 0)
          FROM dealer_inventory di
          JOIN dealer_products dp ON di.product_id = dp.id
          WHERE di.dealer_id = d.dealer_id
            AND dp.model_number = req.model
        ) >= req.qty
      ) as available_product_count
    FROM dealers d
    LEFT JOIN pincode_master pm ON pm.pincode = $1
    WHERE d.status = 'Active'
      AND d.dealer_id != ALL($2::INTEGER[])
      AND (
        d.service_pin = $1
        OR d.pincode = $1
        OR $1 = ANY(string_to_array(COALESCE(d.serviceable_pincodes, ''), ','))
      )
      AND (
        SELECT COUNT(*)
        FROM unnest($3::TEXT[], $5::INTEGER[]) AS req(model, qty)
        WHERE (
          SELECT COALESCE(SUM(di.quantity_available), 0)
          FROM dealer_inventory di
          JOIN dealer_products dp ON di.product_id = dp.id
          WHERE di.dealer_id = d.dealer_id
            AND dp.model_number = req.model
        ) >= req.qty
      ) = $4
    ORDER BY distance_km ASC
    LIMIT 1
  `, [customerPincode, contactedDealerIds, stockModelNumbers, distinctModelCount, stockRequiredQuantities, customerLatitude, customerLongitude]);

  // Check if next dealer found in the same area with inventory
  if (nextDealersResult.rows.length === 0) {
    console.log(`⚠️ No more dealers in area ${customerPincode} with required inventory for order ${orderId}`);

    await pool.query(`
      UPDATE orders
      SET status = 'Pending Admin Review',
          assigned_dealer_id = NULL
      WHERE order_id = $1
    `, [orderId]);

    await pool.query(`
      INSERT INTO order_status_history (order_id, status, remarks, created_at)
      VALUES ($1, 'Pending Admin Review',
              'No more dealers available in customer area with required stock — admin assignment required',
              CURRENT_TIMESTAMP)
    `, [orderId]);

    await pool.query(`
      INSERT INTO order_allocation_log (order_id, log_type, message, details)
      VALUES ($1, 'escalated_to_admin',
              'No more dealers in service area with required stock — sent to admin', $2)
    `, [orderId, JSON.stringify({
      dealers_tried: contactedDealerIds.length,
      reason: 'no_dealers_in_area_with_stock',
      customer_pincode: customerPincode,
      required_products: uniqueProductIds,
      product_count: requiredProductCount
    })]);

    return {
      success: true,
      reallocated: false,
      escalated_to_admin: true,
      message: `No more dealers serving pincode ${customerPincode} have the required products in stock. Order sent to admin panel.`,
      dealers_tried: contactedDealerIds.length
    };
  }

  // Send request to next dealer with verified inventory
  const nextDealer = nextDealersResult.rows[0];
  console.log(`✅ Found next dealer with inventory: ${nextDealer.business_name} (ID: ${nextDealer.dealer_id})`);
  console.log(`   Distance: ${nextDealer.distance_km}km`);
  console.log(`   Has ${nextDealer.available_product_count}/${requiredProductCount} products in stock`);

  const responseDeadline = new Date();
  responseDeadline.setHours(responseDeadline.getHours() + timeoutHours);

  const dealerDistance = parseFloat(nextDealer.distance_km) || 0;

  const requestResult = await pool.query(`
    INSERT INTO dealer_order_requests (
      order_id, dealer_id, request_sequence,
      stock_verified, stock_available, stock_check_details,
      response_deadline, dealer_distance_km, customer_pincode, dealer_service_pin
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING id
  `, [
    orderId,
    nextDealer.dealer_id,
    nextSequence,
    true,
    true,
    JSON.stringify({
      verified_at: new Date().toISOString(),
      products_verified: uniqueProductIds,
      all_products_available: true
    }),
    responseDeadline,
    dealerDistance,
    customerPincode,
    nextDealer.service_pin
  ]);

  // Update order assignment (reset dealer_response_status to Pending for new dealer)
  await pool.query(`
    UPDATE orders
    SET assigned_dealer_id = $1,
        assigned_at = CURRENT_TIMESTAMP,
        status = 'Awaiting Dealer Confirmation',
        dealer_response_status = 'Pending'
    WHERE order_id = $2
  `, [nextDealer.dealer_id, orderId]);

  await updateOrderNumberForDealer(pool, orderId, nextDealer.dealer_id);

  // Record reallocation in status history so Admin portal reflects it
  await pool.query(`
    INSERT INTO order_status_history (order_id, status, remarks, created_at)
    VALUES ($1, 'Awaiting Dealer Confirmation', $2, CURRENT_TIMESTAMP)
  `, [orderId, `Reallocated to dealer #${nextDealer.business_name || nextDealer.dealer_id} (attempt ${nextSequence}) - inventory verified`]);

  // Log reallocation with inventory verification
  await pool.query(`
    INSERT INTO order_allocation_log (order_id, dealer_id, log_type, message, details)
    VALUES ($1, $2, 'request_sent', 'Order reallocated to next nearest dealer with verified inventory', $3)
  `, [orderId, nextDealer.dealer_id, JSON.stringify({
    request_id: requestResult.rows[0].id,
    sequence: nextSequence,
    previous_dealer_id: previousDealerId,
    distance_km: dealerDistance,
    reason: 'previous_dealer_declined',
    stock_verified: true,
    products_in_stock: uniqueProductIds
  })]);

  console.log(`✅ Order ${orderId} reallocated to dealer ${nextDealer.dealer_id} (${nextDealer.business_name})`);

  return {
    success: true,
    reallocated: true,
    request_id: requestResult.rows[0].id,
    dealer_id: nextDealer.dealer_id,
    dealer_name: nextDealer.business_name,
    distance_km: dealerDistance,
    sequence: nextSequence,
    response_deadline: responseDeadline,
    message: `Order reallocated to ${nextDealer.business_name}`,
    dealers_tried: contactedDealerIds.length + 1
  };
}
