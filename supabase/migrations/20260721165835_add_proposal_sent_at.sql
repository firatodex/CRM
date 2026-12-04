ALTER TABLE clients ADD COLUMN IF NOT EXISTS proposal_sent_at timestamptz;

-- Backfill existing proposal-stage clients using updated_at as best approximation
UPDATE clients SET proposal_sent_at = updated_at 
WHERE stage = 'proposal' AND proposal_sent_at IS NULL;

-- DB trigger: auto-set proposal_sent_at when stage first flips to 'proposal'
CREATE OR REPLACE FUNCTION set_proposal_sent_at()
RETURNS trigger AS $$
BEGIN
  IF NEW.stage = 'proposal' AND (OLD.stage IS DISTINCT FROM 'proposal') AND NEW.proposal_sent_at IS NULL THEN
    NEW.proposal_sent_at = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_proposal_sent_at ON clients;
CREATE TRIGGER trg_set_proposal_sent_at
  BEFORE UPDATE OF stage ON clients
  FOR EACH ROW
  EXECUTE FUNCTION set_proposal_sent_at();