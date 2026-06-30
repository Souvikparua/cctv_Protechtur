import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

// GET - Return the dealer pricing import history and the full raw dataset of one
// import (defaults to the most recent). Backs the admin "view entire imported
// dataset" requirement with original column names preserved.
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');

    const pool = getPool();

    // Defensive: table may not exist if migration 003 hasn't been applied yet.
    const tableCheck = await pool.query("SELECT to_regclass('public.product_import_log') AS tbl");
    if (!tableCheck.rows[0].tbl) {
      return NextResponse.json({ success: true, latest: null, history: [] });
    }

    const history = await pool.query(
      `SELECT id, file_name, uploaded_by, total_rows, new_products, duplicates_found,
              products_updated, failed_rows, status, created_at
         FROM product_import_log
        WHERE import_type = 'dealer'
        ORDER BY created_at DESC
        LIMIT 20`
    );

    let latestRow;
    if (idParam) {
      const byId = await pool.query(
        `SELECT * FROM product_import_log WHERE id = $1 AND import_type = 'dealer' LIMIT 1`,
        [parseInt(idParam, 10)]
      );
      latestRow = byId.rows[0];
    } else {
      const latest = await pool.query(
        `SELECT * FROM product_import_log WHERE import_type = 'dealer' ORDER BY created_at DESC LIMIT 1`
      );
      latestRow = latest.rows[0];
    }

    let latest = null;
    if (latestRow) {
      const rawRows: Record<string, unknown>[] = Array.isArray(latestRow.raw_data) ? latestRow.raw_data : [];
      // Preserve original column order: collect keys in first-seen order across rows.
      const columns: string[] = [];
      const seen = new Set<string>();
      for (const r of rawRows) {
        for (const key of Object.keys(r || {})) {
          if (!seen.has(key)) {
            seen.add(key);
            columns.push(key);
          }
        }
      }

      latest = {
        id: latestRow.id,
        file_name: latestRow.file_name,
        uploaded_by: latestRow.uploaded_by,
        total_rows: latestRow.total_rows,
        new_products: latestRow.new_products,
        duplicates_found: latestRow.duplicates_found,
        products_updated: latestRow.products_updated,
        failed_rows: latestRow.failed_rows,
        status: latestRow.status,
        created_at: latestRow.created_at,
        columns,
        rows: rawRows,
      };
    }

    return NextResponse.json({ success: true, latest, history: history.rows });
  } catch (error) {
    console.error('Error fetching dealer import log:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to fetch import log' },
      { status: 500 }
    );
  }
}
