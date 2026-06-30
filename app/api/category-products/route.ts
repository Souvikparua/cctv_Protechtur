import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { getCategoryTable } from '@/lib/category-bulk-upload';
import { convertGoogleDriveUrl } from '@/lib/excel-import';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

// Unified manual add/edit endpoint for category products. Works for any category
// table and only deals with the customer-facing fields shown in the admin form:
//   Model (name), Description, HSN, MRP (original_price), Sale to Cust ex GST,
//   Sale to Cust with GST (price), Image.
// The per-category typed APIs are left untouched. New rows have their other
// NOT NULL columns (brand/camera_type/resolution/channels…) auto-filled, exactly
// like the Excel import does.

const NUMERIC_TYPES = new Set([
  'numeric', 'integer', 'bigint', 'double precision', 'real', 'smallint', 'decimal',
]);

function toNum(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = parseFloat(String(v).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

async function fillRequiredColumns(
  pool: ReturnType<typeof getPool>,
  table: string,
  cols: Record<string, unknown>,
) {
  const explicit = new Set(Object.keys(cols));
  const required = await pool.query(
    `SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = $1 AND is_nullable = 'NO' AND column_default IS NULL AND column_name <> 'id'`,
    [table],
  );
  for (const { column_name, data_type } of required.rows) {
    if (!explicit.has(column_name)) {
      cols[column_name] = NUMERIC_TYPES.has(data_type) ? 0 : data_type === 'boolean' ? false : '';
    }
  }
  return cols;
}

// POST - Create a product in the given category
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const category = String(body.category || '');
    const table = getCategoryTable(category);
    if (!table) {
      return NextResponse.json({ success: false, error: 'Invalid category' }, { status: 400 });
    }

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Model is required' }, { status: 400 });
    }

    const pool = getPool();
    const mrp = toNum(body.original_price);
    const exGst = toNum(body.sale_price_ex_gst);
    const withGst = toNum(body.price);

    const cols: Record<string, unknown> = {
      name,
      hsn_code: body.hsn_code ? String(body.hsn_code).trim() : null,
      description: body.description ? String(body.description) : null,
      original_price: mrp ?? 0,
      sale_price_ex_gst: exGst ?? 0,
      price: withGst ?? mrp ?? 0,
      image: body.image ? convertGoogleDriveUrl(String(body.image)) : null,
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : true,
    };

    await fillRequiredColumns(pool, table, cols);

    const names = Object.keys(cols);
    const result = await pool.query(
      `INSERT INTO ${table} (${names.map((c) => `"${c}"`).join(', ')})
       VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
      names.map((c) => cols[c]),
    );

    return NextResponse.json({ success: true, product: result.rows[0] });
  } catch (error) {
    console.error('Error creating category product:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to create product' },
      { status: 500 },
    );
  }
}

// PUT - Update the customer-facing fields of a product (?id=)
export async function PUT(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Product ID is required' }, { status: 400 });
    }

    const body = await request.json();
    const table = getCategoryTable(String(body.category || ''));
    if (!table) {
      return NextResponse.json({ success: false, error: 'Invalid category' }, { status: 400 });
    }

    const setClauses: string[] = [];
    const params: unknown[] = [];
    let p = 1;
    const add = (col: string, val: unknown) => {
      setClauses.push(`${col} = $${p++}`);
      params.push(val);
    };

    if (body.name !== undefined) add('name', String(body.name).trim());
    if (body.description !== undefined) add('description', body.description ? String(body.description) : null);
    if (body.hsn_code !== undefined) add('hsn_code', body.hsn_code ? String(body.hsn_code).trim() : null);
    if (body.original_price !== undefined) add('original_price', toNum(body.original_price) ?? 0);
    if (body.sale_price_ex_gst !== undefined) add('sale_price_ex_gst', toNum(body.sale_price_ex_gst) ?? 0);
    if (body.price !== undefined) add('price', toNum(body.price) ?? 0);
    if (body.image !== undefined) add('image', body.image ? convertGoogleDriveUrl(String(body.image)) : null);
    if (body.is_active !== undefined) add('is_active', Boolean(body.is_active));
    setClauses.push('updated_at = CURRENT_TIMESTAMP');

    params.push(id);
    const pool = getPool();
    const result = await pool.query(
      `UPDATE ${table} SET ${setClauses.join(', ')} WHERE id = $${p} RETURNING *`,
      params,
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, product: result.rows[0] });
  } catch (error) {
    console.error('Error updating category product:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to update product' },
      { status: 500 },
    );
  }
}
