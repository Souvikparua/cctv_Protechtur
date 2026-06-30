import { NextResponse } from 'next/server';
import { reallocateOrder } from '@/lib/order-reallocation';


/**
 * Order Reallocation API
 * Reallocates order to next nearest dealer when previous dealer declines.
 * Thin wrapper around lib/order-reallocation.ts — internal callers should call
 * reallocateOrder() directly instead of fetching this endpoint.
 */

export async function POST(request: Request) {
  try {
    const { orderId, previousDealerId, previousSequence } = await request.json();

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'Order ID is required' },
        { status: 400 }
      );
    }

    const result = await reallocateOrder({ orderId, previousDealerId, previousSequence });
    const { statusCode, ...body } = result;
    return NextResponse.json(body, { status: statusCode ?? 200 });

  } catch (error: any) {
    console.error('Error reallocating order:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to reallocate order' },
      { status: 500 }
    );
  }
}
