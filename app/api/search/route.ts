import { NextResponse } from 'next/server'
import { getPool } from '@/lib/db'
import {
  buildCatalogUnion,
  normalizeImage,
  MIN_QUERY_LENGTH,
  type SearchProduct,
  type SearchResponse,
} from '@/lib/search'

export const dynamic = 'force-dynamic'

/**
 * Customer product search over the storefront catalog.
 *
 * The catalog lives in the per-category `*_products` tables (wifi_camera_products,
 * hd_combo_products, …) — these hold the admin-set customer `price`. The B2B
 * `dealer_products` table is intentionally NOT searched here: its `base_price` is
 * 0 for imported stock, which is what produced the "RS 0" buy bug.
 *
 * Strategy:
 *   1. Token-AND ILIKE over name/brand/description (handles multi-word queries).
 *   2. pg_trgm similarity fallback so typos still resolve.
 * Results are ordered by exact/prefix name match first. Response shape is kept
 * backward compatible with the existing search UI.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const q = String(searchParams.get('q') || '').trim()

    const sizeRaw = parseInt(searchParams.get('pageSize') || searchParams.get('limit') || '8', 10)
    const pageSize = Math.min(Math.max(Number.isFinite(sizeRaw) ? sizeRaw : 8, 1), 60)
    const pageRaw = parseInt(searchParams.get('page') || '1', 10)
    const page = Math.max(Number.isFinite(pageRaw) ? pageRaw : 1, 1)
    const offset = (page - 1) * pageSize

    const base: Omit<SearchResponse, 'products' | 'total' | 'fuzzy'> = {
      categories: [],
      brands: [],
      page,
      pageSize,
    }

    if (!q || q.length < MIN_QUERY_LENGTH) {
      return NextResponse.json({ ...base, products: [], total: 0, fuzzy: false } satisfies SearchResponse)
    }

    const pool = getPool()
    const catalog = buildCatalogUnion()
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean)

    let rows: any[] = []
    let total = 0
    let fuzzy = false

    // --- 1. Token-AND ILIKE -------------------------------------------------
    // $1..$n = "%token%", then exact, prefix, limit, offset.
    const tokenClauses = tokens
      .map((_, i) => `(name ILIKE $${i + 1} OR brand ILIKE $${i + 1} OR COALESCE(description, '') ILIKE $${i + 1})`)
      .join(' AND ')
    const exactIdx = tokens.length + 1
    const prefixIdx = tokens.length + 2
    const limitIdx = tokens.length + 3
    const offsetIdx = tokens.length + 4

    const ilikeSql = `
      WITH catalog AS (${catalog})
      SELECT *, count(*) OVER() AS total_count
      FROM catalog
      WHERE ${tokenClauses}
      ORDER BY (lower(name) = lower($${exactIdx})) DESC,
               (name ILIKE $${prefixIdx}) DESC,
               name ASC
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `
    const ilikeParams = [...tokens.map((t) => `%${t}%`), q, `${q}%`, pageSize, offset]
    const res = await pool.query(ilikeSql, ilikeParams)
    rows = res.rows
    total = rows.length > 0 ? Number(rows[0].total_count) : 0

    // --- 2. Fuzzy fallback (typo tolerance) ---------------------------------
    if (rows.length === 0) {
      try {
        const fuzzySql = `
          WITH catalog AS (${catalog})
          SELECT *, similarity(name, $1) AS sim, count(*) OVER() AS total_count
          FROM catalog
          WHERE name % $1 OR brand % $1
          ORDER BY sim DESC, name ASC
          LIMIT $2 OFFSET $3
        `
        const fres = await pool.query(fuzzySql, [q, pageSize, offset])
        rows = fres.rows
        total = rows.length > 0 ? Number(rows[0].total_count) : 0
        fuzzy = rows.length > 0
      } catch (e) {
        // pg_trgm not available — keep empty result rather than erroring.
        console.error('Search fuzzy fallback failed:', e)
      }
    }

    const products: SearchProduct[] = rows.map((r) => ({
      id: Number(r.id),
      category: r.category ?? null,
      name: r.name,
      image_url: normalizeImage(r.image),
      retail_price: r.price != null ? Number(r.price) : null,
      original_price: r.original_price != null ? Number(r.original_price) : null,
      company: r.brand ?? null,
      segment: r.category_label ?? null,
      rating: r.rating != null ? Number(r.rating) : null,
      reviews: r.reviews != null ? Number(r.reviews) : null,
      in_stock: null,
      stock_quantity: null,
      sku: null,
    }))

    return NextResponse.json({ ...base, products, total, fuzzy } satisfies SearchResponse)
  } catch (err) {
    console.error('Search API error:', err)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
