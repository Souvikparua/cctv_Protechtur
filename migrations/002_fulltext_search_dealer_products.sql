-- Migration 002: PostgreSQL Full-Text + Fuzzy search for the real product catalog.
--
-- The storefront catalog lives in `dealer_products` (the table every /products/[id]
-- page reads from). The earlier 001 migration targeted a `products` table that does
-- not exist in this database, so this migration supersedes it for live search.
--
-- What it does:
--   1. Enables pg_trgm (fuzzy / typo-tolerant matching).
--   2. Adds an optional `tags` column (no short-description column existed).
--   3. Adds a weighted, auto-maintained `search_vector` (GENERATED ALWAYS ... STORED).
--      A generated column is used instead of a trigger on purpose: it updates
--      atomically on every INSERT/UPDATE, can never drift out of sync, and needs
--      no separate function/trigger to maintain. This fully satisfies the
--      "automatically update on create/update" requirement.
--   4. Creates a GIN index on the vector and trigram GIN indexes for fuzzy search.
--   5. Adds a search_vector to the existing `brands` table for completeness.
--
-- Safe to run multiple times (idempotent via IF NOT EXISTS).

BEGIN;

-- 1. Extensions ---------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Optional tags column -----------------------------------------------------
ALTER TABLE dealer_products ADD COLUMN IF NOT EXISTS tags text;

-- 3. Weighted generated search vector -----------------------------------------
--    A = product name (model_number)            -> highest relevance
--    B = brand (company) + category (segment)
--    C = product_type + full description + short note (price_note) + tags
--    D = specifications                          -> lowest relevance
ALTER TABLE dealer_products
  ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(model_number, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(company, '')),      'B') ||
    setweight(to_tsvector('english', coalesce(segment, '')),      'B') ||
    setweight(to_tsvector('english', coalesce(product_type, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(description, '')),  'C') ||
    setweight(to_tsvector('english', coalesce(price_note, '')),   'C') ||
    setweight(to_tsvector('english', coalesce(tags, '')),         'C') ||
    setweight(to_tsvector('english', coalesce(specifications, '')), 'D')
  ) STORED;

-- 4. Indexes ------------------------------------------------------------------
-- Full-text GIN index (fast @@ matching + ts_rank).
CREATE INDEX IF NOT EXISTS idx_dealer_products_search_vector
  ON dealer_products USING GIN (search_vector);

-- Trigram GIN indexes for fuzzy / typo-tolerant matching (similarity, %, ILIKE).
CREATE INDEX IF NOT EXISTS idx_dealer_products_model_trgm
  ON dealer_products USING GIN (model_number gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_dealer_products_company_trgm
  ON dealer_products USING GIN (company gin_trgm_ops);

-- Btree helpers for the structured filters (brand / category / type / active).
CREATE INDEX IF NOT EXISTS idx_dealer_products_company ON dealer_products (company);
CREATE INDEX IF NOT EXISTS idx_dealer_products_segment ON dealer_products (segment);
CREATE INDEX IF NOT EXISTS idx_dealer_products_is_active ON dealer_products (is_active);

-- 5. Brands table search vector (separate catalog of brand names) --------------
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'brands') THEN
    ALTER TABLE brands ADD COLUMN IF NOT EXISTS search_vector tsvector
      GENERATED ALWAYS AS (to_tsvector('english', coalesce(name, ''))) STORED;
    CREATE INDEX IF NOT EXISTS idx_brands_search_vector ON brands USING GIN (search_vector);
    CREATE INDEX IF NOT EXISTS idx_brands_name_trgm ON brands USING GIN (name gin_trgm_ops);
  END IF;
END $$;

COMMIT;
