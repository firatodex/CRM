ALTER TABLE deals
  ADD COLUMN IF NOT EXISTS product_sold text,
  ADD COLUMN IF NOT EXISTS delivered_at date,
  ADD COLUMN IF NOT EXISTS delivery_status boolean DEFAULT false;

-- Backfill existing 3 CRM clients as not yet delivered
UPDATE deals SET delivery_status = false WHERE delivery_status IS NULL;