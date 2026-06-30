import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

// Manual add/edit + bulk delete for dealer products using the Excel dealer fields
// (PIC, Model, HSN, Description, SALE to dealer ex/with GST, Pur from dealer ex/with
// GST, Available Stock). Mirrors the import: sets dealer_purchase_price /
// dealer_sale_price from the ex-GST values without touching base_price/percentage
// columns, so the calculate_dealer_prices trigger stays dormant and values persist.
// The existing /api/dealer-products endpoint is left untouched.

function toNum(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = parseFloat(String(v).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

function buildUpdate(body: any) {
  const setClauses: string[] = [];
  const params: any[] = [];
  let p = 1;
  const add = (col: string, val: any) => {
    setClauses.push(`${col} = $${p++}`);
    params.push(val);
  };

  if (body.model_number !== undefined) add('model_number', String(body.model_number).trim());
  if (body.product_code !== undefined) add('product_code', body.product_code ? String(body.product_code).trim() : null);
  if (body.hsn_code !== undefined) add('hsn_code', body.hsn_code ? String(body.hsn_code).trim() : null);
  if (body.description !== undefined) add('description', body.description ? String(body.description) : null);

  const saleEx = toNum(body.sale_to_dealer_ex_gst);
  const saleWith = toNum(body.sale_to_dealer_with_gst);
  const purEx = toNum(body.pur_from_dealer_ex_gst);
  const purWith = toNum(body.pur_from_dealer_with_gst);
  const stock = toNum(body.stock_quantity);

  if (saleEx !== null) {
    add('sale_to_dealer_ex_gst', saleEx);
    add('dealer_purchase_price', saleEx);
  }
  if (saleWith !== null) add('sale_to_dealer_with_gst', saleWith);
  if (purEx !== null) {
    add('pur_from_dealer_ex_gst', purEx);
    add('dealer_sale_price', purEx);
  }
  if (purWith !== null) add('pur_from_dealer_with_gst', purWith);
  if (stock !== null) {
    const s = Math.max(0, Math.round(stock));
    add('stock_quantity', s);
    add('in_stock', s > 0);
  }
  if (body.is_active !== undefined) add('is_active', Boolean(body.is_active));
  setClauses.push('updated_at = CURRENT_TIMESTAMP');

  return { setClauses, params, nextParam: p };
}

// POST - Create a dealer product (upsert by PIC when supplied)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const model = String(body.model_number || '').trim();
    if (!model) {
      return NextResponse.json({ success: false, error: 'Model is required' }, { status: 400 });
    }

    const pool = getPool();
    const pic = body.product_code ? String(body.product_code).trim() : null;

    // Reuse an existing row when the PIC already exists.
    let id: number | null = null;
    if (pic) {
      const existing = await pool.query('SELECT id FROM dealer_products WHERE product_code = $1 LIMIT 1', [pic]);
      if (existing.rows.length > 0) id = existing.rows[0].id;
    }

    if (id === null) {
      const ins = await pool.query(
        `INSERT INTO dealer_products (product_code, company, segment, model_number, product_type, in_stock, is_active)
         VALUES ($1, $2, $3, $4, $5, true, true) RETURNING id`,
        [pic, body.company || 'Imported', body.segment || 'General', model, body.product_type || 'Single Product'],
      );
      id = ins.rows[0].id;
    }

    const { setClauses, params, nextParam } = buildUpdate(body);
    params.push(id);
    const result = await pool.query(
      `UPDATE dealer_products SET ${setClauses.join(', ')} WHERE id = $${nextParam} RETURNING *`,
      params,
    );

    return NextResponse.json({ success: true, product: result.rows[0] });
  } catch (error: any) {
    console.error('Error creating dealer product:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to create product' }, { status: 500 });
  }
}

// PUT - Update a dealer product by id (?id=)
export async function PUT(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Product ID is required' }, { status: 400 });
    }

    const body = await request.json();
    const { setClauses, params, nextParam } = buildUpdate(body);
    params.push(id);

    const pool = getPool();
    const result = await pool.query(
      `UPDATE dealer_products SET ${setClauses.join(', ')} WHERE id = $${nextParam} RETURNING *`,
      params,
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, product: result.rows[0] });
  } catch (error: any) {
    console.error('Error updating dealer product:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to update product' }, { status: 500 });
  }
}

// DELETE - Bulk delete by ids (body { ids: number[] } or ?ids=1,2,3)
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let ids: unknown = undefined;
    try {
      const body = await request.json();
      ids = body?.ids;
    } catch {
      /* no body */
    }
    if (!Array.isArray(ids)) {
      const q = searchParams.get('ids');
      if (q) ids = q.split(',');
    }

    const cleanIds = Array.isArray(ids)
      ? ids.map((x) => parseInt(String(x), 10)).filter((n) => Number.isFinite(n))
      : [];

    if (cleanIds.length === 0) {
      return NextResponse.json({ success: false, error: 'No product ids provided' }, { status: 400 });
    }

    const pool = getPool();

    // Products referenced by proformas/transactions can't be hard-deleted without
    // corrupting those financial records (the FKs are NO ACTION). Find them and
    // deactivate instead; hard-delete the rest (other references cascade).
    const refResult = await pool.query(
      `SELECT DISTINCT product_id FROM (
         SELECT product_id FROM dealer_proforma_items WHERE product_id = ANY($1::int[])
         UNION
         SELECT product_id FROM dealer_transaction_items WHERE product_id = ANY($1::int[])
       ) t`,
      [cleanIds],
    );
    const referenced = new Set<number>(refResult.rows.map((r) => r.product_id));
    const deletableIds = cleanIds.filter((id) => !referenced.has(id));
    const referencedIds = cleanIds.filter((id) => referenced.has(id));

    let deleted = 0;
    let deactivated = 0;

    if (deletableIds.length > 0) {
      const del = await pool.query('DELETE FROM dealer_products WHERE id = ANY($1::int[]) RETURNING id', [deletableIds]);
      deleted = del.rowCount ?? 0;
    }
    if (referencedIds.length > 0) {
      const upd = await pool.query(
        `UPDATE dealer_products
            SET is_active = false, in_stock = false, stock_quantity = 0, updated_at = CURRENT_TIMESTAMP
          WHERE id = ANY($1::int[]) RETURNING id`,
        [referencedIds],
      );
      deactivated = upd.rowCount ?? 0;
    }

    return NextResponse.json({ success: true, deleted, deactivated });
  } catch (error: any) {
    console.error('Error bulk deleting dealer products:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to delete products' }, { status: 500 });
  }
}
