import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { getPool } from '@/lib/db';
import { getCategoryUploadConfig, MASTER_IMPORT_HEADERS, type CategoryField } from '@/lib/category-bulk-upload';
import { findRowsByHeader, hasPicColumn } from '@/lib/excel-import';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

// ─── New-format (8-column) helpers ───────────────────────────────────────────

const TABLE_FOR_CATEGORY: Record<string, string> = {
  'hd-combo':         'hd_combo_products',
  'ip-combo':         'ip_combo_products',
  'wifi-camera':      'wifi_camera_products',
  '4g-sim-camera':    'sim_4g_camera_products',
  'solar-camera':     'solar_camera_products',
  'body-worn-camera': 'body_worn_camera_products',
  'hd-camera':        'hd_camera_products',
  'ip-camera':        'ip_camera_products',
};

function convertGoogleDriveUrl(url: string): string {
  if (!url) return url;
  const trimmed = url.trim();
  if (trimmed.includes('drive.google.com/uc')) return trimmed;
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/?#&]+)/);
  if (fileMatch) return `https://drive.google.com/uc?export=view&id=${fileMatch[1]}`;
  const idMatch = trimmed.match(/[?&]id=([^&]+)/);
  if (idMatch) return `https://drive.google.com/uc?export=view&id=${idMatch[1]}`;
  return trimmed;
}

function toNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = parseFloat(String(value).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

// ─── Shared helpers ───────────────────────────────────────────────────────────

function normalizeHeader(value: unknown) {
  return String(value || '').trim().toLowerCase();
}

function getCellValue(row: Record<string, unknown>, header: string) {
  const expected = normalizeHeader(header);
  const foundKey = Object.keys(row).find((key) => normalizeHeader(key) === expected);
  return foundKey ? row[foundKey] : undefined;
}

// ─── Legacy-format helpers ────────────────────────────────────────────────────

function parsePriceInput(value: unknown) {
  const normalized = String(value ?? '').replace(/,/g, '').trim();
  const match = normalized.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (!match) return { amount: null as number | null, note: '' };

  const amount = Number(match[1]);
  const note = normalized.slice(normalized.indexOf(match[1]) + match[1].length).trim();
  return { amount: Number.isFinite(amount) ? amount : null, note };
}

function parseBoolean(value: unknown, defaultValue: boolean) {
  if (value === undefined || value === null || value === '') return defaultValue;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;

  const normalized = String(value).trim().toLowerCase();
  if (['yes', 'y', 'true', '1', 'active', 'enabled'].includes(normalized)) return true;
  if (['no', 'n', 'false', '0', 'inactive', 'disabled'].includes(normalized)) return false;
  return defaultValue;
}

function parseSpecs(value: unknown) {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  return String(value ?? '')
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function coerceFieldValue(field: CategoryField, rawValue: unknown, priceFallback?: number) {
  const empty = rawValue === undefined || rawValue === null || rawValue === '';
  const value = empty ? field.defaultValue : rawValue;

  if (field.column === 'price') {
    const parsed = parsePriceInput(value);
    return { value: parsed.amount, note: parsed.note };
  }

  if (field.column === 'original_price' && empty && priceFallback !== undefined) {
    return { value: priceFallback, note: '' };
  }

  if (field.type === 'number') {
    const parsed = parsePriceInput(value);
    return { value: parsed.amount, note: parsed.note };
  }

  if (field.type === 'integer') {
    const parsed = parseInt(String(value ?? ''), 10);
    return { value: Number.isFinite(parsed) ? parsed : null, note: '' };
  }

  if (field.type === 'boolean') {
    return { value: parseBoolean(value, Boolean(field.defaultValue)), note: '' };
  }

  if (field.type === 'specs') {
    return { value: parseSpecs(value), note: '' };
  }

  if (value === null) {
    return { value: null, note: '' };
  }

  return { value: String(value ?? '').trim(), note: '' };
}

function buildInsertQuery(table: string, columns: string[], rowCount: number) {
  const quotedColumns = columns.map((column) => `"${column}"`).join(', ');
  const placeholders: string[] = [];
  let paramIndex = 1;

  for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
    const rowPlaceholders = columns.map(() => `$${paramIndex++}`);
    placeholders.push(`(${rowPlaceholders.join(', ')})`);
  }

  return `INSERT INTO ${table} (${quotedColumns}) VALUES ${placeholders.join(', ')} RETURNING id`;
}

// ─── GET: download sample Excel ───────────────────────────────────────────────

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = String(searchParams.get('category') || '');

  // Dataset mode: return the latest imported Excel (all columns + actual data)
  // for this category so the admin can view the entire uploaded sheet.
  if (searchParams.get('dataset') === '1') {
    return getCategoryDataset(category);
  }

  // Sample download: full master pricing sheet headers.
  if (searchParams.get('format') === 'new') {
    const headers = MASTER_IMPORT_HEADERS as unknown as string[];
    const worksheet = XLSX.utils.aoa_to_sheet([headers]);
    worksheet['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 4, 16) }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${category || 'category'}-product-sample.xlsx"`,
      },
    });
  }

  // Legacy per-category sample (kept for backward compatibility; not surfaced in UI)
  const config = getCategoryUploadConfig(category);
  if (!config) {
    return NextResponse.json({ success: false, error: 'Invalid category selected' }, { status: 400 });
  }

  const headers = config.fields.map((field) => field.header);
  const worksheet = XLSX.utils.aoa_to_sheet([headers]);
  worksheet['!cols'] = headers.map((header) => ({ wch: Math.max(header.length + 4, 16) }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `${config.label} Products`.slice(0, 31));

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${category}-product-sample.xlsx"`,
    },
  });
}

// Return the most recent import's full dataset for a category (original columns).
async function getCategoryDataset(category: string) {
  const pool = getPool();
  const tableCheck = await pool.query("SELECT to_regclass('public.product_import_log') AS tbl");
  if (!tableCheck.rows[0].tbl) {
    return NextResponse.json({ success: true, latest: null });
  }

  const result = await pool.query(
    `SELECT id, file_name, uploaded_by, total_rows, created_at, raw_data
       FROM product_import_log
      WHERE import_type = 'category' AND category = $1
      ORDER BY created_at DESC
      LIMIT 1`,
    [category]
  );

  const row = result.rows[0];
  if (!row) {
    return NextResponse.json({ success: true, latest: null });
  }

  const rawRows: Record<string, unknown>[] = Array.isArray(row.raw_data) ? row.raw_data : [];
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

  return NextResponse.json({
    success: true,
    latest: {
      id: row.id,
      file_name: row.file_name,
      uploaded_by: row.uploaded_by,
      total_rows: row.total_rows,
      created_at: row.created_at,
      columns,
      rows: rawRows,
    },
  });
}

// ─── POST: process uploaded Excel ─────────────────────────────────────────────

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  const category = String(formData.get('category') || '');
  const uploadedBy = String(formData.get('uploadedBy') || 'admin');

  if (!file) {
    return NextResponse.json({ success: false, error: 'No Excel file provided' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = XLSX.read(buffer, { type: 'buffer' });

  // New master format — robustly find the PIC header row (handles title/blank
  // rows above the headers and data on a secondary sheet).
  const newFormatRows = findRowsByHeader(workbook, (cells) => hasPicColumn(cells));
  if (newFormatRows && newFormatRows.length > 0) {
    return handleNewFormat(newFormatRows, category, file.name, uploadedBy);
  }

  // Legacy per-category format (no PIC column).
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rows.length === 0) {
    return NextResponse.json({ success: false, error: 'No rows found in Excel file' }, { status: 400 });
  }

  return handleLegacyFormat(rows, category);
}

// ─── NEW FORMAT handler: PIC-based upsert with partial update ─────────────────

async function handleNewFormat(
  rows: Record<string, unknown>[],
  category: string,
  fileName: string,
  uploadedBy: string,
) {
  const table = TABLE_FOR_CATEGORY[category];
  if (!table) {
    return NextResponse.json({ success: false, error: 'Invalid category selected' }, { status: 400 });
  }

  const pool = getPool();

  // Verify migration was applied
  const colCheck = await pool.query(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_name = $1 AND column_name = 'product_code'
     ) AS exists`,
    [table]
  );
  if (!colCheck.rows[0].exists) {
    return NextResponse.json({
      success: false,
      error: `Run add-category-product-code-and-pricing.sql in pgAdmin before using the new upload format.`,
    }, { status: 400 });
  }

  // Each category table has its own NOT NULL columns (brand, camera_type,
  // resolution, channels, hdd, cable, …) that the 8-column format does not carry.
  // Fill them with safe placeholders so new products insert cleanly and still
  // appear under the correct category.
  const EXPLICIT_COLS = new Set([
    'product_code', 'name', 'hsn_code', 'description',
    'original_price', 'sale_price_ex_gst', 'price', 'image', 'is_active',
  ]);
  const NUMERIC_TYPES = new Set([
    'numeric', 'integer', 'bigint', 'double precision', 'real', 'smallint', 'decimal',
  ]);
  const requiredColsResult = await pool.query(
    `SELECT column_name, data_type FROM information_schema.columns
      WHERE table_name = $1 AND is_nullable = 'NO' AND column_default IS NULL AND column_name <> 'id'`,
    [table]
  );
  const fillCols = requiredColsResult.rows.filter(
    (r: { column_name: string }) => !EXPLICIT_COLS.has(r.column_name)
  );

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let imagesImported = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 2;

    try {
      const pic         = String(getCellValue(row, 'PIC (PRODUCT INVENTORY CODE)') ?? '').trim();
      const model       = String(getCellValue(row, 'Model') ?? '').trim();
      const hsnCode     = String(getCellValue(row, 'HSN code') ?? '').trim();
      const description = String(getCellValue(row, 'Description') ?? '').trim();
      const mrpRaw      = getCellValue(row, 'MRP');
      const exGstRaw    = getCellValue(row, 'Sale to Cust ex GST');
      const withGstRaw  = getCellValue(row, 'Sale to Cust with GST');
      const imageRaw    = String(getCellValue(row, 'IMAGE') ?? '').trim();

      if (!pic && !model) {
        skipped++;
        continue;
      }

      const mrp      = toNumber(mrpRaw);
      const exGst    = toNumber(exGstRaw);
      const withGst  = toNumber(withGstRaw);
      const imageUrl = imageRaw ? convertGoogleDriveUrl(imageRaw) : null;

      // Check for existing product by PIC
      let existingId: number | null = null;
      if (pic) {
        const existResult = await pool.query(
          `SELECT id FROM ${table} WHERE product_code = $1 LIMIT 1`,
          [pic]
        );
        if (existResult.rows.length > 0) existingId = existResult.rows[0].id;
      }

      if (existingId !== null) {
        // Partial UPDATE — only overwrite non-blank values
        const setClauses: string[] = [];
        const params: unknown[]   = [];
        let   p                   = 1;

        const add = (col: string, val: unknown) => {
          if (val !== null && val !== undefined && val !== '') {
            setClauses.push(`${col} = $${p++}`);
            params.push(val);
          }
        };

        add('name',              model);
        add('hsn_code',          hsnCode);
        add('description',       description);
        add('original_price',    mrp);
        add('sale_price_ex_gst', exGst);
        add('price',             withGst);
        add('image',             imageUrl);
        setClauses.push(`updated_at = CURRENT_TIMESTAMP`);

        params.push(existingId);
        await pool.query(
          `UPDATE ${table} SET ${setClauses.join(', ')} WHERE id = $${p}`,
          params
        );
        updated++;
        if (imageUrl) imagesImported++;
      } else {
        if (!model) {
          errors.push(`Row ${rowNumber}: PIC "${pic}" is new but Model is blank — skipped`);
          skipped++;
          continue;
        }

        // New product: per spec, NULL/empty numeric fields are stored as 0.
        const insertCols: Record<string, unknown> = {
          product_code:      pic || null,
          name:              model,
          hsn_code:          hsnCode || null,
          description:       description || null,
          original_price:    mrp ?? 0,
          sale_price_ex_gst: exGst ?? 0,
          price:             withGst ?? mrp ?? 0,
          image:             imageUrl || null,
          is_active:         true,
        };
        // Supply placeholders for this table's other required NOT NULL columns.
        for (const { column_name, data_type } of fillCols) {
          insertCols[column_name] = NUMERIC_TYPES.has(data_type)
            ? 0
            : data_type === 'boolean'
            ? false
            : '';
        }
        const insertColNames = Object.keys(insertCols);
        await pool.query(
          `INSERT INTO ${table} (${insertColNames.map((c) => `"${c}"`).join(', ')})
           VALUES (${insertColNames.map((_, idx) => `$${idx + 1}`).join(', ')})`,
          insertColNames.map((c) => insertCols[c])
        );
        created++;
        if (imageUrl) imagesImported++;
      }
    } catch (err) {
      errors.push(`Row ${rowNumber}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const total = rows.length;
  const importedAt = new Date().toISOString();

  // Log the import operation (best-effort; never fail the import on logging errors).
  try {
    await pool.query(
      `INSERT INTO product_import_log
         (import_type, category, file_name, uploaded_by, total_rows, new_products,
          duplicates_found, products_updated, failed_rows, images_imported, status, error_details, raw_data)
       VALUES ('category', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        category,
        fileName || null,
        uploadedBy || 'admin',
        total,
        created,
        updated,
        updated,
        errors.length,
        imagesImported,
        errors.length > 0 ? 'completed_with_errors' : 'completed',
        errors.length > 0 ? errors.join('\n') : null,
        JSON.stringify(rows),
      ]
    );
  } catch (logErr) {
    console.error('Failed to write category import log:', logErr);
  }

  return NextResponse.json({
    success: true,
    format: 'new',
    summary: {
      total,
      created,
      duplicates_found: updated,
      updated,
      skipped,
      errors: errors.length,
      images_imported: imagesImported,
      imported_at: importedAt,
      error_details: errors,
    },
    message: `Import complete — ${created} new, ${updated} updated, ${skipped} skipped${errors.length ? `, ${errors.length} errors` : ''}`,
  });
}

// ─── LEGACY FORMAT handler: category-specific fields, plain INSERT ─────────────

async function handleLegacyFormat(rows: Record<string, unknown>[], category: string) {
  const config = getCategoryUploadConfig(category);
  if (!config) {
    return NextResponse.json({ success: false, error: 'Invalid category selected' }, { status: 400 });
  }

  const uploadedHeaders = new Set(Object.keys(rows[0]).map(normalizeHeader));
  const missingHeaders = config.fields
    .filter((field) => field.required)
    .map((field) => field.header)
    .filter((header) => !uploadedHeaders.has(normalizeHeader(header)));

  if (missingHeaders.length > 0) {
    return NextResponse.json(
      {
        success: false,
        error: `Missing required Excel columns: ${missingHeaders.join(', ')}`,
        expectedColumns: config.fields.map((field) => field.header),
      },
      { status: 400 }
    );
  }

  const errors: string[] = [];
  const payloadRows: unknown[][] = [];
  const columns = [...config.fields.map((field) => field.column), 'price_note'];

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const valuesByColumn = new Map<string, unknown>();
    let priceValue: number | undefined;
    let priceNote = '';

    for (const field of config.fields) {
      const rawValue = getCellValue(row, field.header);
      const coerced = coerceFieldValue(field, rawValue, priceValue);

      if (field.column === 'price') {
        priceValue = typeof coerced.value === 'number' ? coerced.value : undefined;
        priceNote = coerced.note;
      }

      if (field.required && (coerced.value === null || coerced.value === '')) {
        errors.push(`Row ${rowNumber}: ${field.header} is required`);
      }

      if ((field.type === 'number' || field.type === 'integer') && coerced.value === null && field.required) {
        errors.push(`Row ${rowNumber}: ${field.header} must be a valid number`);
      }

      valuesByColumn.set(field.column, coerced.value);
    }

    if (valuesByColumn.has('original_price') && (valuesByColumn.get('original_price') === null || valuesByColumn.get('original_price') === '')) {
      valuesByColumn.set('original_price', priceValue ?? null);
    }

    valuesByColumn.set('price_note', priceNote || null);
    payloadRows.push(columns.map((column) => valuesByColumn.get(column)));
  });

  if (errors.length > 0) {
    return NextResponse.json(
      { success: false, error: 'Excel validation failed', errors },
      { status: 400 }
    );
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await client.query(
      buildInsertQuery(config.table, columns, payloadRows.length),
      payloadRows.flat()
    );
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      format: 'legacy',
      category: config.label,
      summary: {
        total:            rows.length,
        created:          result.rowCount ?? 0,
        duplicates_found: 0,
        updated:          0,
        skipped:          0,
        errors:           0,
        error_details:    [],
      },
      inserted: result.rowCount,
      message: `Imported ${result.rowCount} products`,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`Error bulk uploading ${config.label} products:`, error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to upload products' },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
