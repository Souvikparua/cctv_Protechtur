-- ============================================================================
-- Migration 003: Excel Import & Product/Pricing Synchronization
-- ----------------------------------------------------------------------------
-- Fully idempotent (ADD COLUMN IF NOT EXISTS / CREATE ... IF NOT EXISTS).
-- Additive only — does not alter or drop any existing column or data.
-- Safe to run multiple times.
--
-- Run with:  node run-import-sync-migration.js
--       or:  psql -d cctv_platform -f migrations/003_excel_import_pricing_sync.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Category product tables: product_code (PIC), description, sale_price_ex_gst
--    (mirrors the never-applied add-category-product-code-and-pricing.sql)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
  category_tables text[] := ARRAY[
    'hd_combo_products',
    'ip_combo_products',
    'wifi_camera_products',
    'sim_4g_camera_products',
    'solar_camera_products',
    'body_worn_camera_products',
    'hd_camera_products',
    'ip_camera_products'
  ];
BEGIN
  FOREACH t IN ARRAY category_tables LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %I
        ADD COLUMN IF NOT EXISTS product_code      VARCHAR(50),
        ADD COLUMN IF NOT EXISTS description       TEXT,
        ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0', t);
      EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS %I ON %I(product_code) WHERE product_code IS NOT NULL',
        'idx_' || t || '_product_code', t);
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 2. dealer_products: PIC + HSN + the four explicit dealer GST columns
--    Raw imported row is archived in the existing custom_fields JSONB column.
-- ---------------------------------------------------------------------------
ALTER TABLE dealer_products
  ADD COLUMN IF NOT EXISTS product_code             VARCHAR(50),
  ADD COLUMN IF NOT EXISTS hsn_code                 VARCHAR(50),
  ADD COLUMN IF NOT EXISTS sale_to_dealer_ex_gst    NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS sale_to_dealer_with_gst  NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS pur_from_dealer_ex_gst   NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS pur_from_dealer_with_gst NUMERIC(12,2);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dealer_products_product_code
  ON dealer_products(product_code) WHERE product_code IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. product_import_log: audit trail for every import + raw dataset archive.
--    Backs "log all import operations" and the dealer "view entire dataset".
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_import_log (
  id                SERIAL PRIMARY KEY,
  import_type       VARCHAR(20)  NOT NULL,            -- 'category' | 'dealer'
  category          VARCHAR(50),                      -- category slug for category imports
  file_name         VARCHAR(255),
  uploaded_by       VARCHAR(120),
  total_rows        INTEGER DEFAULT 0,
  new_products      INTEGER DEFAULT 0,
  duplicates_found  INTEGER DEFAULT 0,
  products_updated  INTEGER DEFAULT 0,
  failed_rows       INTEGER DEFAULT 0,
  images_imported   INTEGER DEFAULT 0,
  status            VARCHAR(20) DEFAULT 'completed',
  error_details     TEXT,
  raw_data          JSONB,                            -- full dataset with original column names
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_import_log_type_created
  ON product_import_log(import_type, created_at DESC);
