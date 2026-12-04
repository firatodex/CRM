ALTER TABLE clients_parked
  ADD COLUMN IF NOT EXISTS discovery_team_size text,
  ADD COLUMN IF NOT EXISTS discovery_monthly_leads text,
  ADD COLUMN IF NOT EXISTS discovery_current_tool text,
  ADD COLUMN IF NOT EXISTS discovery_lost_deals text,
  ADD COLUMN IF NOT EXISTS discovery_decision_maker text,
  ADD COLUMN IF NOT EXISTS discovery_switch_openness text,
  ADD COLUMN IF NOT EXISTS discovery_completed_at timestamptz;

ALTER TABLE clients_without_website
  ADD COLUMN IF NOT EXISTS discovery_team_size text,
  ADD COLUMN IF NOT EXISTS discovery_monthly_leads text,
  ADD COLUMN IF NOT EXISTS discovery_current_tool text,
  ADD COLUMN IF NOT EXISTS discovery_lost_deals text,
  ADD COLUMN IF NOT EXISTS discovery_decision_maker text,
  ADD COLUMN IF NOT EXISTS discovery_switch_openness text,
  ADD COLUMN IF NOT EXISTS discovery_completed_at timestamptz;