import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { updateOrderNumberForDealer } from '@/lib/order-numbering';

/**
 * Admin Assignment Management API
 *
 * GET  ?type=pending           → orders with status 'Awaiting Dealer Confirmation'
 * GET  ?type=expired           → orders in 'Awaiting Admin Assignment' / 24-h expired
 * GET  ?type=history&orderId=X → full order_assignment_history for one order
 * GET  ?type=dealers&pincode=X → active dealers sorted by distance to pincode
 * POST { action:'manual_assign', orderId, dealerId, adminId, remarks } → manual assignment
 * POST { action:'notify_admin',  orderId }                             → re-send admin alert
 */

// ─── GET ────────────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'pending';
    const pool = getPool();

    // ── Pending Dealer Acceptance ──────────────────────────────────────────
    if (type === 'pending') {
      const result = await pool.query(`
        SELECT
          o.order_id,
          o.order_number,
          o.customer_name,
          o.customer_phone,
          o.pincode,
          o.installation_address,
          o.total_amount,
          o.status,
          o.assignment_method,
          o.dealer_response_status,
          o.assigned_at,
          o.assignment_expiry_time,
          d.dealer_id,
          d.business_name  AS dealer_name,
          d.phone_number   AS dealer_phone,
          dor.response_deadline,
          dor.request_sequence,
          dor.dealer_distance_km,
          EXTRACT(EPOCH FROM (o.assignment_expiry_time - NOW())) / 3600 AS expiry_hours_remaining,
          EXTRACT(EPOCH FROM (dor.response_deadline  - NOW())) / 3600 AS deadline_hours_remaining,
          (
            SELECT json_agg(json_build_object(
              'item_name', oi.item_name, 'quantity', oi.quantity, 'total_price', oi.total_price
            ))
            FROM order_items oi WHERE oi.order_id = o.order_id
          ) AS order_items
        FROM orders o
        LEFT JOIN dealers d   ON d.dealer_id = o.assigned_dealer_id
        LEFT JOIN dealer_order_requests dor
          ON dor.order_id = o.order_id AND dor.dealer_id = o.assigned_dealer_id
          AND dor.request_status = 'pending'
        WHERE o.status = 'Awaiting Dealer Confirmation'
          AND o.dealer_response_status = 'Pending'
        ORDER BY o.assigned_at ASC
      `);

      return NextResponse.json({ success: true, orders: result.rows, count: result.rows.length });
    }

    // ── Expired / Awaiting Admin Assignment ───────────────────────────────
    if (type === 'expired') {
      const result = await pool.query(`
        SELECT
          o.order_id,
          o.order_number,
          o.customer_name,
          o.customer_phone,
          o.pincode,
          o.installation_address,
          o.total_amount,
          o.status,
          o.assignment_method,
          o.dealer_response_status,
          o.assigned_at,
          o.assignment_expiry_time,
          o.created_at,
          (
            SELECT COUNT(*) FROM dealer_order_requests WHERE order_id = o.order_id
          ) AS dealers_tried,
          (
            SELECT json_agg(json_build_object(
              'item_name', oi.item_name, 'quantity', oi.quantity, 'total_price', oi.total_price
            ))
            FROM order_items oi WHERE oi.order_id = o.order_id
          ) AS order_items,
          (
            SELECT json_agg(json_build_object(
              'dealer_name', d2.business_name,
              'status',      dor2.request_status,
              'responded_at',dor2.responded_at,
              'sequence',    dor2.request_sequence
            ) ORDER BY dor2.request_sequence)
            FROM dealer_order_requests dor2
            JOIN dealers d2 ON d2.dealer_id = dor2.dealer_id
            WHERE dor2.order_id = o.order_id
          ) AS dealer_attempts
        FROM orders o
        WHERE o.status IN ('Awaiting Admin Assignment','Pending Admin Review')
           OR (o.dealer_response_status = 'Expired')
        ORDER BY o.assignment_expiry_time ASC NULLS LAST, o.created_at ASC
      `);

      return NextResponse.json({ success: true, orders: result.rows, count: result.rows.length });
    }

    // ── Assignment History for one order ──────────────────────────────────
    if (type === 'history') {
      const orderId = searchParams.get('orderId');
      if (!orderId) {
        return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
      }

      const histResult = await pool.query(`
        SELECT
          oah.*,
          d.business_name AS dealer_name,
          d.phone_number  AS dealer_phone,
          a.username      AS assigned_by_admin_name
        FROM order_assignment_history oah
        LEFT JOIN dealers d ON d.dealer_id = oah.dealer_id
        LEFT JOIN admins  a ON a.admin_id  = oah.assigned_by_admin_id
        WHERE oah.order_id = $1
        ORDER BY oah.assigned_at ASC
      `, [orderId]);

      const logResult = await pool.query(`
        SELECT oal.*, d.business_name AS dealer_name
        FROM order_allocation_log oal
        LEFT JOIN dealers d ON d.dealer_id = oal.dealer_id
        WHERE oal.order_id = $1
        ORDER BY oal.created_at ASC
      `, [orderId]);

      return NextResponse.json({
        success: true,
        history: histResult.rows,
        allocation_log: logResult.rows
      });
    }

    // ── Dealers available for manual assignment ───────────────────────────
    if (type === 'dealers') {
      const pincode = searchParams.get('pincode') || '';

      const result = await pool.query(`
        SELECT
          d.dealer_id,
          d.unique_dealer_id,
          d.business_name,
          d.full_name,
          d.phone_number,
          d.district,
          d.state,
          d.pincode AS dealer_pincode,
          d.status,
          CASE
            WHEN d.latitude IS NOT NULL AND pm.latitude IS NOT NULL THEN
              ROUND((6371 * acos(LEAST(1,
                cos(radians(pm.latitude)) * cos(radians(d.latitude::NUMERIC)) *
                cos(radians(d.longitude::NUMERIC) - radians(pm.longitude)) +
                sin(radians(pm.latitude)) * sin(radians(d.latitude::NUMERIC))
              )))::NUMERIC, 2)
            ELSE NULL
          END AS distance_km
        FROM dealers d
        LEFT JOIN pincode_master pm ON pm.pincode = $1
        WHERE d.status = 'Active'
        ORDER BY distance_km ASC NULLS LAST, d.business_name
      `, [pincode]);

      return NextResponse.json({ success: true, dealers: result.rows });
    }

    return NextResponse.json({ success: false, error: 'Invalid type parameter' }, { status: 400 });

  } catch (error: any) {
    console.error('Admin assignment GET error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch assignment data' },
      { status: 500 }
    );
  }
}

// ─── POST ───────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;
    const pool = getPool();

    // ── Manual Assignment ─────────────────────────────────────────────────
    if (action === 'manual_assign') {
      const { orderId, dealerId, adminId, remarks } = body;
      if (!orderId || !dealerId || !adminId) {
        return NextResponse.json(
          { success: false, error: 'orderId, dealerId, and adminId are required' },
          { status: 400 }
        );
      }

      // Validate dealer
      const dealerResult = await pool.query(
        `SELECT dealer_id, business_name FROM dealers WHERE dealer_id = $1 AND status = 'Active'`,
        [dealerId]
      );
      if (dealerResult.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Dealer not found or not active' },
          { status: 404 }
        );
      }
      const dealer = dealerResult.rows[0];

      // Validate order
      const orderResult = await pool.query(
        `SELECT order_id, order_number, pincode FROM orders WHERE order_id = $1`,
        [orderId]
      );
      if (orderResult.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      }
      const order = orderResult.rows[0];

      await pool.query('BEGIN');
      try {
        // Expire any existing pending dealer requests for this order
        await pool.query(`
          UPDATE dealer_order_requests
          SET request_status = 'cancelled', updated_at = CURRENT_TIMESTAMP
          WHERE order_id = $1 AND request_status = 'pending'
        `, [orderId]);

        // Mark old history entries as cancelled
        await pool.query(`
          UPDATE order_assignment_history
          SET status = 'Cancelled', responded_at = CURRENT_TIMESTAMP,
              remarks = COALESCE(remarks,'') || ' | Superseded by manual admin assignment'
          WHERE order_id = $1 AND status = 'Pending'
        `, [orderId]);

        const expiryResult = await pool.query(`
          SELECT setting_value FROM order_allocation_settings WHERE setting_key = 'assignment_expiry_hours'
        `);
        const expiryHours = parseInt(expiryResult.rows[0]?.setting_value || '24');
        const newExpiry = new Date();
        newExpiry.setHours(newExpiry.getHours() + expiryHours);

        const newDeadline = new Date();
        newDeadline.setHours(newDeadline.getHours() + 6);

        // Create a new dealer_order_request
        const nextSeqResult = await pool.query(
          `SELECT COALESCE(MAX(request_sequence), 0) + 1 AS seq FROM dealer_order_requests WHERE order_id = $1`,
          [orderId]
        );
        const nextSeq = nextSeqResult.rows[0].seq;

        await pool.query(`
          INSERT INTO dealer_order_requests
            (order_id, dealer_id, request_sequence, stock_verified, stock_available,
             response_deadline, customer_pincode, assignment_expiry_time)
          VALUES ($1, $2, $3, false, false, $4, $5, $6)
        `, [orderId, dealerId, nextSeq, newDeadline, order.pincode, newExpiry]);

        // Update order
        await pool.query(`
          UPDATE orders
          SET status = 'Awaiting Dealer Confirmation',
              assigned_dealer_id = $1,
              assigned_at = CURRENT_TIMESTAMP,
              assignment_method = 'Manual',
              dealer_response_status = 'Pending',
              assignment_expiry_time = $2
          WHERE order_id = $3
        `, [dealerId, newExpiry, orderId]);

        await updateOrderNumberForDealer(pool, orderId, dealerId);

        // Insert into history
        await pool.query(`
          INSERT INTO order_assignment_history
            (order_id, dealer_id, assigned_by, assigned_by_admin_id, assignment_method,
             status, sequence, expiry_time, remarks)
          VALUES ($1, $2, 'Admin', $3, 'Manual', 'Pending', $4, $5, $6)
        `, [orderId, dealerId, adminId, nextSeq, newExpiry,
          remarks || `Manually assigned by admin to ${dealer.business_name}`]);

        await pool.query(`
          INSERT INTO order_status_history (order_id, status, remarks, updated_by, created_at)
          VALUES ($1, 'Awaiting Dealer Confirmation', $2, $3, CURRENT_TIMESTAMP)
        `, [orderId,
          `Manually assigned to ${dealer.business_name} by admin`,
          adminId]);

        await pool.query(`
          INSERT INTO order_allocation_log (order_id, dealer_id, log_type, message, details)
          VALUES ($1, $2, 'request_sent', 'Order manually assigned by admin', $3)
        `, [orderId, dealerId, JSON.stringify({
          admin_id: adminId,
          assignment_method: 'Manual',
          remarks
        })]);

        await pool.query('COMMIT');

        return NextResponse.json({
          success: true,
          message: `Order ${order.order_number} manually assigned to ${dealer.business_name}`,
          dealer_name: dealer.business_name,
          order_number: order.order_number
        });

      } catch (err) {
        await pool.query('ROLLBACK');
        throw err;
      }
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });

  } catch (error: any) {
    console.error('Admin assignment POST error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to process assignment action' },
      { status: 500 }
    );
  }
}
