CREATE OR REPLACE FUNCTION cleanup_on_stage_change()
RETURNS trigger AS $$
BEGIN
  -- Lead marked dead: remove from Final Step list, hard-delete open tasks
  IF NEW.stage = 'dead' AND (OLD.stage IS DISTINCT FROM 'dead') THEN
    DELETE FROM final_step_clients WHERE client_id = NEW.id;
    DELETE FROM tasks WHERE client_id = NEW.id;
  END IF;

  -- Lead won (active): remove from Final Step list, tasks stay (post-sale work)
  IF NEW.stage = 'active' AND (OLD.stage IS DISTINCT FROM 'active') THEN
    DELETE FROM final_step_clients WHERE client_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cleanup_on_stage_change ON clients;
CREATE TRIGGER trg_cleanup_on_stage_change
  AFTER UPDATE OF stage ON clients
  FOR EACH ROW
  EXECUTE FUNCTION cleanup_on_stage_change();