import { NextResponse } from 'next/server'
import { getPool } from '@/lib/db'
import { buildPrefixTsQuery, MIN_QUERY_LENGTH } from '@/lib/search'

export const dynamic = 'force-dynamic'

const MAX_SUGGESTIONS = 10

/**
 * Lightweight autocomplete endpoint: returns up to 10 product-name suggestions
 * for the typed prefix. Optimized for low latency — it selects only id + name,
 * hits the GIN index, and falls back to trigram matching for typos.
 *
 * Response: { suggestions: [{ id: number, name: string }] }
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const q = String(searchParams.get('q') || '').trim()

    if (!q || q.length < MIN_QUERY_LENGTH) {
      return NextResponse.json({ suggestions: [] })
    }

    const pool = getPool()
    const tsq = buildPrefixTsQuery(q)

    let rows: any[] = []

    if (tsq) {
      const res = await pool.query(
        `SELECT id, model_number AS name,
                ts_rank(search_vector, to_tsquery('english', $1)) AS rank
         FROM dealer_products
         WHERE is_active IS NOT FALSE
           AND search_vector @@ to_tsquery('english', $1)
         ORDER BY (lower(model_number) = lower($2)) DESC, rank DESC, name ASC
         LIMIT $3`,
        [tsq, q, MAX_SUGGESTIONS]
      )
      rows = res.rows
    }

    // Trigram fallback for typo tolerance.
    if (rows.length === 0) {
      const res = await pool.query(
        `SELECT id, model_number AS name, similarity(coalesce(model_number, ''), $1) AS rank
         FROM dealer_products
         WHERE is_active IS NOT FALSE AND model_number % $1
         ORDER BY rank DESC, name ASC
         LIMIT $2`,
        [q, MAX_SUGGESTIONS]
      )
      rows = res.rows
    }

    return NextResponse.json({
      suggestions: rows.map((r) => ({ id: Number(r.id), name: r.name })),
    })
  } catch (err) {
    console.error('Search suggest API error:', err)
    return NextResponse.json({ suggestions: [] }, { status: 500 })
  }
}
