-- ========================================
-- DEALER ASSIGNMENT TRACKING SYSTEM
-- Adds assignment_method, dealer_response_status,
-- assignment_expiry_time, and order_assignment_history
-- Run this in pgAdmin / psql once.
-- ========================================

-- 1. Extend orders table with assignment tracking fields
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS assignment_method        VARCHAR(20)  DEFAULT 'Auto',
  ADD COLUMN IF NOT EXISTS dealer_response_status   VARCHAR(50)  DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS assignment_expiry_time   TIMESTAMP;

-- 2. Extend dealer_order_requests with expiry time (separate from response_deadline)
ALTER TABLE dealer_order_requests
  ADD COLUMN IF NOT EXISTS assignment_expiry_time TIMESTAMP;

-- 3. Create order_assignment_history table
CREATE TABLE IF NOT EXISTS order_assignment_history (
  id                   SERIAL PRIMARY KEY,
  order_id             INTEGER      NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
  dealer_id            INTEGER      REFERENCES dealers(dealer_id),
  assigned_by          VARCHAR(50)  DEFAULT 'System',     -- 'System' or 'Admin'
  assigned_by_admin_id INTEGER      REFERENCES admins(admin_id),
  assignment_method    VARCHAR(20)  DEFAULT 'Auto',       -- 'Auto' or 'Manual'
  status               VARCHAR(50)  DEFAULT 'Pending',    -- 'Pending','Accepted','Rejected','Expired','Cancelled'
  sequence             INTEGER      DEFAULT 1,
  assigned_at          TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  responded_at         TIMESTAMP,
  expiry_time          TIMESTAMP,
  remarks              TEXT
);

CREATE INDEX IF NOT EXISTS idx_oah_order  ON order_assignment_history(order_id);
CREATE INDEX IF NOT EXISTS idx_oah_dealer ON order_assignment_history(dealer_id);
CREATE INDEX IF NOT EXISTS idx_oah_status ON order_assignment_history(status);
CREATE INDEX IF NOT EXISTS idx_oah_expiry ON order_assignment_history(expiry_time);

-- 4. Indexes on new orders columns
CREATE INDEX IF NOT EXISTS idx_orders_response_status ON orders(dealer_response_status);
CREATE INDEX IF NOT EXISTS idx_orders_expiry          ON orders(assignment_expiry_time);

-- 5. Update the allocation settings to surface 24-hour expiry window
INSERT INTO order_allocation_settings (setting_key, setting_value, description)
VALUES ('assignment_expiry_hours', '24', 'Hours after which an unresponded assignment escalates to admin')
ON CONFLICT (setting_key) DO NOTHING;

-- 6. Backfill existing orders so the new columns are consistent
UPDATE orders
SET assignment_method = 'Auto'
WHERE assignment_method IS NULL;

UPDATE orders
SET dealer_response_status =
  CASE
    WHEN status IN ('Accepted','Dealer Accepted')                       THEN 'Accepted'
    WHEN status IN ('Declined','Rejected')                              THEN 'Rejected'
    WHEN status IN ('Pending Admin Review','Awaiting Admin Assignment') THEN 'Expired'
    WHEN status = 'Awaiting Dealer Confirmation'                        THEN 'Pending'
    ELSE 'Pending'
  END
WHERE dealer_response_status IS NULL OR dealer_response_status = '';
