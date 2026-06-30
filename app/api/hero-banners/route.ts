import { NextResponse } from 'next/server';
import { getActiveHeroBanners } from '@/lib/hero-banners';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const banners = await getActiveHeroBanners();
    return NextResponse.json({ success: true, banners });
  } catch (error) {
    console.error('Failed to fetch hero banners:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch hero banners' },
      { status: 500 }
    );
  }
}
