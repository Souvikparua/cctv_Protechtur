import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

// POST - Admin rejects a task and cancels the order.
// Guard: an order that a dealer has already accepted can NOT be rejected.
export async function POST(request: Request) {
  try {
    const { orderId, actorName } = await request.json();

    if (!orderId) {
      return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
    }

    const pool = getPool();
    await pool.query('BEGIN');
    try {
      // Lock the order row so a concurrent dealer acceptance can't slip through.
      const lock = await pool.query(
        `SELECT order_id, status, dealer_response_status, assigned_dealer_id
         FROM orders
         WHERE order_id = $1
         FOR UPDATE`,
        [Number(orderId)]
      );

      if (lock.rows.length === 0) {
        await pool.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      }

      const row = lock.rows[0];
      const statusLower = String(row.status || '').toLowerCase();
      const dealerAccepted =
        String(row.dealer_response_status || '').toLowerCase() === 'accepted' || statusLower === 'accepted';

      // Cannot reject once a dealer has accepted the order.
      if (dealerAccepted) {
        await pool.query('ROLLBACK');
        return NextResponse.json(
          {
            success: false,
            dealerAccepted: true,
            error: 'A dealer has already accepted this order, so it can no longer be rejected.',
          },
          { status: 409 }
        );
      }

      // Already closed — nothing to reject.
      if (['cancelled', 'completed', 'delivered'].includes(statusLower)) {
        await pool.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: `This order is already ${row.status} and cannot be rejected.` },
          { status: 409 }
        );
      }

      const remark = `Task rejected by ${actorName || 'Protechtur Admin'}`;

      // Cancel the order.
      await pool.query(
        `UPDATE orders
         SET status = 'Cancelled', updated_at = NOW()
         WHERE order_id = $1`,
        [Number(orderId)]
      );

      // Cancel any still-pending dealer requests so a dealer can't accept a cancelled order afterwards.
      await pool.query(
        `UPDATE dealer_order_requests
         SET request_status = 'cancelled', updated_at = NOW()
         WHERE order_id = $1 AND request_status = 'pending'`,
        [Number(orderId)]
      );

      // Record in history so the admin order card reflects it immediately.
      await pool.query(
        `INSERT INTO order_status_history (order_id, status, remarks, created_at)
         VALUES ($1, 'Cancelled', $2, NOW())`,
        [Number(orderId), remark]
      );

      await pool.query('COMMIT');
      return NextResponse.json({ success: true });
    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Error rejecting order task:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to reject task' },
      { status: 500 }
    );
  }
}
