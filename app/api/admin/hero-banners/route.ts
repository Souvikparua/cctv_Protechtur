import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { ensureHeroBannersTable, getAllHeroBanners } from '@/lib/hero-banners';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function toPositiveInt(value: unknown, fallback = 0) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.floor(parsed));
}

export async function GET() {
  try {
    const banners = await getAllHeroBanners();
    return NextResponse.json({ success: true, banners });
  } catch (error) {
    console.error('Failed to fetch admin hero banners:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch hero banners' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHeroBannersTable();
    const pool = getPool();
    const body = await request.json();

    const title = String(body?.title || '').trim();
    const image_url = String(body?.image_url || '').trim();
    const link_url = String(body?.link_url || '').trim();
    const display_order = toPositiveInt(body?.display_order, 0);
    const is_active = body?.is_active !== false;

    if (!image_url) {
      return NextResponse.json(
        { success: false, error: 'A banner image is required' },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
        INSERT INTO homepage_hero_banners (
          title,
          image_url,
          link_url,
          display_order,
          is_active
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `,
      [title, image_url, link_url, display_order, is_active]
    );

    return NextResponse.json({ success: true, banner: result.rows[0] });
  } catch (error) {
    console.error('Failed to create hero banner:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create hero banner' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureHeroBannersTable();
    const pool = getPool();
    const body = await request.json();

    const id = Number(body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { success: false, error: 'Valid banner id is required' },
        { status: 400 }
      );
    }

    const title = String(body?.title || '').trim();
    const image_url = String(body?.image_url || '').trim();
    const link_url = String(body?.link_url || '').trim();
    const display_order = toPositiveInt(body?.display_order, 0);
    const is_active = body?.is_active !== false;

    if (!image_url) {
      return NextResponse.json(
        { success: false, error: 'A banner image is required' },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
        UPDATE homepage_hero_banners
        SET title = $1,
            image_url = $2,
            link_url = $3,
            display_order = $4,
            is_active = $5,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $6
        RETURNING *
      `,
      [title, image_url, link_url, display_order, is_active, id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Banner not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, banner: result.rows[0] });
  } catch (error) {
    console.error('Failed to update hero banner:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update hero banner' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureHeroBannersTable();
    const pool = getPool();
    const body = await request.json();

    const id = Number(body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { success: false, error: 'Valid banner id is required' },
        { status: 400 }
      );
    }

    const is_active = body?.is_active === true;

    const result = await pool.query(
      `
        UPDATE homepage_hero_banners
        SET is_active = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *
      `,
      [is_active, id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Banner not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, banner: result.rows[0] });
  } catch (error) {
    console.error('Failed to toggle hero banner status:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update banner status' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureHeroBannersTable();
    const pool = getPool();
    const idParam = request.nextUrl.searchParams.get('id');
    const id = Number(idParam);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { success: false, error: 'Valid banner id is required' },
        { status: 400 }
      );
    }

    const result = await pool.query(
      'DELETE FROM homepage_hero_banners WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Banner not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete hero banner:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete hero banner' },
      { status: 500 }
    );
  }
}
