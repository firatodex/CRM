
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO settings (key, value) VALUES ('monthly_revenue_target', '500000') ON CONFLICT (key) DO UPDATE SET value = '500000', updated_at = NOW();
