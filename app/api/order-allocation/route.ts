import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { allocateOrder } from '@/lib/order-allocation';

// POST - Allocate order to nearest dealer with stock
// Thin wrapper around lib/order-allocation.ts. Internal callers (order-creation routes)
// should call allocateOrder() directly instead of fetching this endpoint.
export async function POST(request: Request) {
  try {
    const { orderId } = await request.json();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'Order ID is required' },
        { status: 400 }
      );
    }

    const result = await allocateOrder(orderId);
    const { statusCode, ...body } = result;
    return NextResponse.json(body, { status: statusCode ?? 200 });

  } catch (error: any) {
    console.error('Error allocating order:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to allocate order' },
      { status: 500 }
    );
  }
}

// GET - Check allocation status for an order
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('orderId');

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'Order ID is required' },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Get current allocation status
    const statusResult = await pool.query(`
      SELECT 
        dor.*,
        d.business_name as dealer_name,
        d.phone_number as dealer_phone,
        EXTRACT(EPOCH FROM (dor.response_deadline - NOW())) / 3600 as hours_remaining,
        CASE 
          WHEN dor.response_deadline < NOW() AND dor.request_status = 'pending' THEN true
          ELSE false
        END as is_expired
      FROM dealer_order_requests dor
      JOIN dealers d ON dor.dealer_id = d.dealer_id
      WHERE dor.order_id = $1
      ORDER BY dor.request_sequence DESC
      LIMIT 1
    `, [orderId]);

    // Get allocation log
    const logResult = await pool.query(`
      SELECT * FROM order_allocation_log
      WHERE order_id = $1
      ORDER BY created_at DESC
    `, [orderId]);

    if (statusResult.rows.length === 0) {
      return NextResponse.json({
        success: true,
        allocated: false,
        message: 'Order has not been allocated to any dealer yet'
      });
    }

    const currentRequest = statusResult.rows[0];

    return NextResponse.json({
      success: true,
      allocated: true,
      current_request: currentRequest,
      allocation_log: logResult.rows
    });

  } catch (error: any) {
    console.error('Error fetching allocation status:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch allocation status' },
      { status: 500 }
    );
  }
}
