-- Migration: Add full-text search support to products table
-- This migration adds a tsvector column for fast full-text search and indexes

BEGIN;

-- Add tsvector column to products table (if not exists)
ALTER TABLE products ADD COLUMN IF NOT EXISTS search_vector tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('english', coalesce(model_name, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(description, '')), 'B') ||
  setweight(to_tsvector('english', coalesce(sku, '')), 'C') ||
  setweight(to_tsvector('english', coalesce(tags, '')), 'C')
) STORED;

-- Create GIN index on search_vector for fast full-text search
CREATE INDEX IF NOT EXISTS idx_products_search_vector ON products USING GIN(search_vector);

-- Create indexes on individual columns for exact match queries
CREATE INDEX IF NOT EXISTS idx_products_model_name_ilike ON products (model_name);
CREATE INDEX IF NOT EXISTS idx_products_sku_ilike ON products (sku);

-- Add similar indexes for categories and brands (if tables exist)
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM information_schema.tables WHERE table_name = 'categories') THEN
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS search_vector tsvector GENERATED ALWAYS AS (
      to_tsvector('english', coalesce(name, ''))
    ) STORED;
    
    CREATE INDEX IF NOT EXISTS idx_categories_search_vector ON categories USING GIN(search_vector);
    CREATE INDEX IF NOT EXISTS idx_categories_name_ilike ON categories (name);
  END IF;
  
  IF EXISTS(SELECT 1 FROM information_schema.tables WHERE table_name = 'brands') THEN
    ALTER TABLE brands ADD COLUMN IF NOT EXISTS search_vector tsvector GENERATED ALWAYS AS (
      to_tsvector('english', coalesce(name, ''))
    ) STORED;
    
    CREATE INDEX IF NOT EXISTS idx_brands_search_vector ON brands USING GIN(search_vector);
    CREATE INDEX IF NOT EXISTS idx_brands_name_ilike ON brands (name);
  END IF;
END $$;

COMMIT;
