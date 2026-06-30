// lib/search.ts
// Shared helpers + types for PostgreSQL full-text + fuzzy product search.
// The catalog lives in `dealer_products` (see app/products/[id]/page.tsx).

export type SearchProduct = {
  id: number
  /** Storefront category key (e.g. "hd-combo") — identifies the source table/route. */
  category: string | null
  name: string
  image_url: string | null
  retail_price: number | null
  original_price: number | null
  company: string | null
  segment: string | null
  rating: number | null
  reviews: number | null
  in_stock: boolean | null
  stock_quantity: number | null
  sku: string | null
  rank?: number
}

/**
 * The customer-facing storefront catalog is split across one table per category.
 * Search/buy must read these (they hold the admin-set customer `price`), NOT the
 * B2B `dealer_products` table (whose `base_price` is 0 for imported stock).
 */
export const CATEGORY_TABLES: { table: string; key: string; label: string }[] = [
  { table: 'wifi_camera_products', key: 'wifi-camera', label: 'WiFi Camera' },
  { table: 'solar_camera_products', key: 'solar-camera', label: 'Solar Camera' },
  { table: 'ip_combo_products', key: 'ip-combo', label: 'IP Combo' },
  { table: 'ip_camera_products', key: 'ip-camera', label: 'IP Camera' },
  { table: 'hd_combo_products', key: 'hd-combo', label: 'HD Combo' },
  { table: 'hd_camera_products', key: 'hd-camera', label: 'HD Camera' },
  { table: 'body_worn_camera_products', key: 'body-worn-camera', label: 'Body Worn Camera' },
  { table: 'sim_4g_camera_products', key: '4g-sim-camera', label: '4G SIM Camera' },
]

/** UNION ALL across the category tables, exposing a common customer-facing shape. */
export function buildCatalogUnion(): string {
  return CATEGORY_TABLES.map(
    ({ table, key, label }) => `
      SELECT id, '${key}'::text AS category, '${label}'::text AS category_label,
             name, brand, price, original_price, image, description,
             rating, reviews
      FROM ${table}
      WHERE is_active = true`
  ).join('\n      UNION ALL')
}

export type SearchResponse = {
  products: SearchProduct[]
  // categories/brands are kept in the shape for backward compatibility with the
  // existing SearchBar dropdown. They are returned empty because no /category or
  // /brand routes exist yet (populating them would create dead links). Category &
  // brand are still ranked *inside* the product search vector.
  categories: { id: string; name: string }[]
  brands: { id: number; name: string }[]
  total: number
  page: number
  pageSize: number
  fuzzy: boolean
}

export type SearchFilters = {
  company?: string
  segment?: string
  minPrice?: number
  maxPrice?: number
  inStockOnly?: boolean
}

export const IMAGE_FALLBACK = '/pdt.png'
export const MIN_QUERY_LENGTH = 2

/**
 * Build a safe prefix tsquery string for to_tsquery():
 *   "Samsung cam" -> "samsung:* & cam:*"
 * Strips tsquery operators/punctuation so user input can never produce a
 * syntax error or be used for injection.
 */
export function buildPrefixTsQuery(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => `${t}:*`)
    .join(' & ')
}

/** Normalize image_url the same way the product detail page does. */
export function normalizeImage(url?: string | null): string {
  const u = (url || '').trim()
  if (!u || u === '/placeholder.png') return IMAGE_FALLBACK
  return u
}

/**
 * Build a parameterized WHERE fragment for the structured filters, starting at
 * SQL placeholder index `startIdx`. Always excludes inactive products.
 */
export function buildFilterClause(
  filters: SearchFilters,
  startIdx: number
): { sql: string; params: any[] } {
  const clauses: string[] = ['is_active IS NOT FALSE']
  const params: any[] = []
  let i = startIdx

  if (filters.company) {
    clauses.push(`company ILIKE $${i++}`)
    params.push(filters.company)
  }
  if (filters.segment) {
    clauses.push(`segment ILIKE $${i++}`)
    params.push(filters.segment)
  }
  if (typeof filters.minPrice === 'number' && Number.isFinite(filters.minPrice)) {
    clauses.push(`COALESCE(base_price, 0) >= $${i++}`)
    params.push(filters.minPrice)
  }
  if (typeof filters.maxPrice === 'number' && Number.isFinite(filters.maxPrice)) {
    clauses.push(`COALESCE(base_price, 0) <= $${i++}`)
    params.push(filters.maxPrice)
  }
  if (filters.inStockOnly) {
    clauses.push(`(in_stock IS TRUE AND COALESCE(stock_quantity, 0) > 0)`)
  }

  return { sql: clauses.join(' AND '), params }
}

/** Parse filter values out of URLSearchParams. */
export function parseFilters(sp: URLSearchParams): SearchFilters {
  const company = (sp.get('company') || '').trim()
  const segment = (sp.get('segment') || '').trim()
  const minPrice = parseFloat(sp.get('minPrice') || '')
  const maxPrice = parseFloat(sp.get('maxPrice') || '')
  const inStock = (sp.get('inStock') || '').toLowerCase()

  return {
    company: company || undefined,
    segment: segment || undefined,
    minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    inStockOnly: inStock === 'true' || inStock === '1',
  }
}
