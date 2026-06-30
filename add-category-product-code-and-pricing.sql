-- ============================================================
-- Migration: Add product_code, description, sale_price_ex_gst
--            to all 8 category product tables
-- Run once in pgAdmin before deploying the updated upload code
-- ============================================================

-- HD Combo
ALTER TABLE hd_combo_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_hd_combo_product_code
  ON hd_combo_products(product_code) WHERE product_code IS NOT NULL;

-- IP Combo
ALTER TABLE ip_combo_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_ip_combo_product_code
  ON ip_combo_products(product_code) WHERE product_code IS NOT NULL;

-- WiFi Camera
ALTER TABLE wifi_camera_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wifi_camera_product_code
  ON wifi_camera_products(product_code) WHERE product_code IS NOT NULL;

-- 4G SIM Camera
ALTER TABLE sim_4g_camera_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sim_4g_camera_product_code
  ON sim_4g_camera_products(product_code) WHERE product_code IS NOT NULL;

-- Solar Camera
ALTER TABLE solar_camera_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_solar_camera_product_code
  ON solar_camera_products(product_code) WHERE product_code IS NOT NULL;

-- Body Worn Camera
ALTER TABLE body_worn_camera_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_body_worn_product_code
  ON body_worn_camera_products(product_code) WHERE product_code IS NOT NULL;

-- HD Camera
ALTER TABLE hd_camera_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_hd_camera_product_code
  ON hd_camera_products(product_code) WHERE product_code IS NOT NULL;

-- IP Camera
ALTER TABLE ip_camera_products
  ADD COLUMN IF NOT EXISTS product_code     VARCHAR(50),
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS sale_price_ex_gst DECIMAL(10,2) DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_ip_camera_product_code
  ON ip_camera_products(product_code) WHERE product_code IS NOT NULL;
