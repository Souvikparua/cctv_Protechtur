-- Add latitude and longitude columns to orders table
-- This stores the customer's exact location picked from the map on the buy-now page,
-- so order allocation can find the nearest dealer using the customer's precise coordinates
-- (falling back to the pincode_master centroid when these are NULL).

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS customer_latitude DECIMAL(10, 8),
ADD COLUMN IF NOT EXISTS customer_longitude DECIMAL(11, 8);

COMMENT ON COLUMN orders.customer_latitude IS 'Geographic latitude of the customer location pinned on the map at checkout';
COMMENT ON COLUMN orders.customer_longitude IS 'Geographic longitude of the customer location pinned on the map at checkout';

-- Index for any future geospatial lookups
CREATE INDEX IF NOT EXISTS idx_orders_customer_coordinates ON orders(customer_latitude, customer_longitude);
