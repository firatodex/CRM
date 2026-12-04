BEGIN;

-- Step 1: Move lead-stage rows from clients → clients_with_website
INSERT INTO clients_with_website (id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags)
SELECT id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags
FROM clients WHERE stage = 'lead';

DELETE FROM clients WHERE stage = 'lead';

-- Step 2: Move lead-stage rows from clients_with_website → clients
-- (only rows that were originally there, not the ones we just inserted)
-- We use the backup to identify original clients_with_website lead rows
INSERT INTO clients (id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags)
SELECT id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags
FROM all_leads_backup WHERE source_table = 'clients_with_website' AND stage = 'lead';

DELETE FROM clients_with_website 
WHERE id IN (SELECT id FROM all_leads_backup WHERE source_table = 'clients_with_website' AND stage = 'lead');

COMMIT;