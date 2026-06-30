// lib/order-allocation.ts
// Core order → nearest-dealer allocation logic, callable in-process.
//
// IMPORTANT: This used to live only inside app/api/order-allocation/route.ts and was
// invoked by the order-creation routes via a server-side fetch() to NEXT_PUBLIC_BASE_URL.
// That public-URL round-trip was silently broken in production: nginx 301-redirects
// http→https, and Node's fetch drops the POST body when following a 301, so the
// allocation never ran (orders reached admin but were never sent to a dealer).
// Calling this function directly removes the HTTP hop entirely.
import { getPool } from '@/lib/db';
import { updateOrderNumberForDealer } from '@/lib/order-numbering';

export interface AllocationResult {
  success: boolean;
  allocated?: boolean;
  escalated_to_admin?: boolean;
  error?: string;
  message?: string;
  request_id?: number;
  dealer_id?: number;
  dealer_name?: string;
  distance_km?: number;
  response_deadline?: Date;
  timeout_hours?: number;
  skip_reason?: string;
  /** HTTP status for the thin route wrapper; internal callers can ignore it. */
  statusCode?: number;
}

/**
 * Allocate an order to the nearest active dealer that serves the customer's pincode
 * and has all ordered products in stock. Idempotent: if the order already has dealer
 * requests, it is skipped. Throws on unexpected DB errors (callers decide how to handle).
 */
export async function allocateOrder(orderId: number | string): Promise<AllocationResult> {
  const pool = getPool();

  // Check if order is already allocated to prevent duplicates
  const existingAllocation = await pool.query(`
    SELECT COUNT(*) as count FROM dealer_order_requests WHERE order_id = $1
  `, [orderId]);

  if (parseInt(existingAllocation.rows[0].count) > 0) {
    console.log(`⚠️ Order ${orderId} already has dealer requests. Skipping duplicate allocation.`);
    return {
      success: true,
      allocated: false,
      message: 'Order already allocated',
      skip_reason: 'duplicate_allocation_prevented'
    };
  }

  // Step 1: Get order details and items (ONLY products, not services)
  const orderResult = await pool.query(`
    SELECT o.*,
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

  // Log allocation start
  await pool.query(`
    INSERT INTO order_allocation_log (order_id, log_type, message, details)
    VALUES ($1, 'allocation_started', 'Order allocation process initiated', $2)
  `, [orderId, JSON.stringify({
    customer_pincode: customerPincode,
    products_count: order.product_names ? order.product_names.length : 0
  })]);

  // Step 2: Get timeout setting
  const settingsResult = await pool.query(`
    SELECT setting_value FROM order_allocation_settings
    WHERE setting_key = 'dealer_response_timeout_hours'
  `);
  const timeoutHours = parseInt(settingsResult.rows[0]?.setting_value || '6');

  // Step 3: Find the nearest active dealer who has ALL products in stock
  // Match order item names to dealer_products model numbers
  // NOTE: We only check PRODUCTS, not services (Installation, AMC, etc.)
  console.log(`📍 Finding nearest dealer for order ${order.order_number} (pincode: ${customerPincode})`);
  console.log(`📦 Checking inventory for ${order.product_names ? order.product_names.length : 0} product(s):`, order.product_names);

  // Count how many unique products are in the order (filter out nulls and ensure array exists)
  const uniqueProductNames = (order.product_names || []).filter((name: any) => name !== null);

  // Extract model numbers from product names (remove "(with Installation)" or "(with AMC)" suffixes)
  // Example: "CP-UVC-T1100L2 (with Installation)" → "CP-UVC-T1100L2"
  const productModelNumbers = uniqueProductNames.map((name: string) => {
    // Extract text before first parenthesis, trim whitespace
    const match = name.match(/^([^(]+)/);
    return match ? match[1].trim() : name.trim();
  });

  const requiredProductCount = productModelNumbers.length;

  // 🛑 CRITICAL: If order has NO products, escalate to admin immediately
  if (requiredProductCount === 0) {
    console.log(`⚠️ Order ${order.order_number} has NO products - escalating to admin`);

    await pool.query(`
      UPDATE orders
      SET status = 'Pending Admin Review',
          assigned_dealer_id = NULL
      WHERE order_id = $1
    `, [orderId]);

    await pool.query(`
      INSERT INTO order_allocation_log (order_id, log_type, message, details)
      VALUES ($1, 'escalated_to_admin', 'Order has no products - sent to admin', $2)
    `, [orderId, JSON.stringify({
      customer_pincode: customerPincode,
      reason: 'no_products_in_order'
    })]);

    return {
      success: true,
      allocated: false,
      escalated_to_admin: true,
      message: 'Order has no products. Sent to admin panel for review.'
    };
  }

  console.log(`📦 Extracted model numbers for inventory check:`, productModelNumbers);

  // Guard: if pincode is missing we cannot match service areas — escalate immediately
  if (!customerPincode) {
    await pool.query(`
      UPDATE orders SET status = 'Pending Admin Review', assigned_dealer_id = NULL WHERE order_id = $1
    `, [orderId]);
    await pool.query(`
      INSERT INTO order_allocation_log (order_id, log_type, message, details)
      VALUES ($1, 'escalated_to_admin', 'Customer pincode missing — cannot auto-assign', $2)
    `, [orderId, JSON.stringify({ reason: 'missing_customer_pincode' })]);
    return {
      success: true, allocated: false, escalated_to_admin: true,
      message: 'Customer pincode missing. Order sent to admin panel.'
    };
  }

  // Aggregate the required quantity per product model so we can verify dealers hold
  // ENOUGH stock (not merely a single unit). Quantities come from the order_items
  // aggregate aligned by index with the product names (raw arrays, before null filtering,
  // to keep name↔quantity indexes in sync).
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

  // Step 3 (fixed): Find active dealers who:
  //   a) Serve the customer pincode (service_pin | pincode | serviceable_pincodes list)
  //   b) Have EVERY ordered product in stock with sufficient quantity (>= ordered qty)
  // Then sort by geographic distance (nearest first) and pick the closest. A dealer who
  // lacks sufficient stock for any product is filtered out, so the next nearest qualifying
  // dealer is chosen automatically.
  const finalDealersResult = await pool.query(`
    SELECT
      d.dealer_id, d.business_name, d.unique_dealer_id,
      d.service_pin, d.latitude, d.longitude, d.phone_number,
      CASE
        WHEN d.latitude IS NOT NULL AND COALESCE($5::NUMERIC, pm.latitude) IS NOT NULL THEN
          ROUND((6371 * acos(LEAST(1,
            cos(radians(COALESCE($5::NUMERIC, pm.latitude))) * cos(radians(d.latitude::NUMERIC)) *
            cos(radians(d.longitude::NUMERIC) - radians(COALESCE($6::NUMERIC, pm.longitude))) +
            sin(radians(COALESCE($5::NUMERIC, pm.latitude))) * sin(radians(d.latitude::NUMERIC))
          )))::NUMERIC, 2)
        ELSE 9999
      END AS distance_km,
      (
        SELECT COUNT(*)
        FROM unnest($2::TEXT[], $3::INTEGER[]) AS req(model, qty)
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
      AND (
        d.service_pin = $1
        OR d.pincode = $1
        OR $1 = ANY(string_to_array(COALESCE(d.serviceable_pincodes, ''), ','))
      )
      AND (
        SELECT COUNT(*)
        FROM unnest($2::TEXT[], $3::INTEGER[]) AS req(model, qty)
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
  `, [customerPincode, stockModelNumbers, stockRequiredQuantities, distinctModelCount, customerLatitude, customerLongitude]);

  // Step 4: Check if any dealer was found in the customer's service area
  if (finalDealersResult.rows.length === 0) {
    console.log(`⚠️ No dealer found serving pincode ${customerPincode} with required inventory for order ${order.order_number}`);

    await pool.query(`
      UPDATE orders
      SET status = 'Pending Admin Review',
          assigned_dealer_id = NULL
      WHERE order_id = $1
    `, [orderId]);

    await pool.query(`
      INSERT INTO order_allocation_log (order_id, log_type, message, details)
      VALUES ($1, 'escalated_to_admin', 'No dealer in service area with required stock — sent to admin', $2)
    `, [orderId, JSON.stringify({
      customer_pincode: customerPincode,
      reason: 'no_dealer_in_area_with_stock',
      required_products: productModelNumbers,
      product_count: requiredProductCount
    })]);

    return {
      success: true,
      allocated: false,
      escalated_to_admin: true,
      message: `No dealer serving pincode ${customerPincode} has the required products in stock. Order sent to admin panel.`
    };
  }

  // Step 5: Send request to nearest dealer with verified inventory
  const firstDealer = finalDealersResult.rows[0];
  console.log(`✅ Found dealer with inventory: ${firstDealer.business_name} (ID: ${firstDealer.dealer_id})`);
  console.log(`   Distance: ${firstDealer.distance_km}km`);
  console.log(`   Has ${firstDealer.available_product_count}/${requiredProductCount} products in stock`);

  const responseDeadline = new Date();
  responseDeadline.setHours(responseDeadline.getHours() + timeoutHours);

  const dealerDistance = parseFloat(firstDealer.distance_km) || 0;

  const requestResult = await pool.query(`
    INSERT INTO dealer_order_requests (
      order_id, dealer_id, request_sequence,
      stock_verified, stock_available, stock_check_details,
      response_deadline, dealer_distance_km, customer_pincode, dealer_service_pin
    )
    VALUES ($1, $2, 1, true, true, $3, $4, $5, $6, $7)
    RETURNING id
  `, [
    orderId,
    firstDealer.dealer_id,
    JSON.stringify({
      verified_at: new Date().toISOString(),
      products_verified: uniqueProductNames,
      all_products_available: true
    }),
    responseDeadline,
    dealerDistance,
    customerPincode,
    firstDealer.service_pin
  ]);

  // Step 6: Update order status, assignment tracking fields, and assign formatted dealer order number
  const expiryHoursResult = await pool.query(`
    SELECT setting_value FROM order_allocation_settings WHERE setting_key = 'assignment_expiry_hours'
  `);
  const expiryHours = parseInt(expiryHoursResult.rows[0]?.setting_value || '24');
  const assignmentExpiry = new Date();
  assignmentExpiry.setHours(assignmentExpiry.getHours() + expiryHours);

  await pool.query(`
    UPDATE orders
    SET status = 'Awaiting Dealer Confirmation',
        assigned_dealer_id = $2,
        assigned_at = CURRENT_TIMESTAMP,
        assignment_method = 'Auto',
        dealer_response_status = 'Pending',
        assignment_expiry_time = $3
    WHERE order_id = $1
  `, [orderId, firstDealer.dealer_id, assignmentExpiry]);

  // Also set expiry on the dealer_order_request row
  await pool.query(`
    UPDATE dealer_order_requests SET assignment_expiry_time = $1 WHERE order_id = $2 AND dealer_id = $3
  `, [assignmentExpiry, orderId, firstDealer.dealer_id]);

  await updateOrderNumberForDealer(pool, orderId, firstDealer.dealer_id);

  // Insert into order_assignment_history
  await pool.query(`
    INSERT INTO order_assignment_history
      (order_id, dealer_id, assigned_by, assignment_method, status, sequence, expiry_time, remarks)
    VALUES ($1, $2, 'System', 'Auto', 'Pending', 1, $3, $4)
  `, [orderId, firstDealer.dealer_id, assignmentExpiry,
    `Auto-assigned to ${firstDealer.business_name} (${dealerDistance} km) - inventory verified`]);

  // Record in status history so Admin portal reflects it immediately
  await pool.query(`
    INSERT INTO order_status_history (order_id, status, remarks, created_at)
    VALUES ($1, 'Awaiting Dealer Confirmation', $2, CURRENT_TIMESTAMP)
  `, [orderId, `Order sent to dealer ${firstDealer.business_name || firstDealer.dealer_id} (${dealerDistance} km) - inventory verified`]);

  // Log request sent with inventory verification
  await pool.query(`
    INSERT INTO order_allocation_log (order_id, dealer_id, log_type, message, details)
    VALUES ($1, $2, 'request_sent', 'Order request sent to nearest dealer with verified inventory', $3)
  `, [orderId, firstDealer.dealer_id, JSON.stringify({
    request_id: requestResult.rows[0].id,
    sequence: 1,
    deadline: responseDeadline,
    stock_verified: true,
    products_in_stock: uniqueProductNames,
    distance_km: dealerDistance
  })]);

  return {
    success: true,
    allocated: true,
    request_id: requestResult.rows[0].id,
    dealer_id: firstDealer.dealer_id,
    dealer_name: firstDealer.business_name,
    distance_km: dealerDistance,
    response_deadline: responseDeadline,
    timeout_hours: timeoutHours,
    message: `Order request sent to ${firstDealer.business_name}`
  };
}
