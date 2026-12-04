BEGIN;

-- Step 1: Move 86 website leads from clients → clients_parked
INSERT INTO clients_parked (id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags, discovery_team_size, discovery_monthly_leads, discovery_current_tool, discovery_lost_deals, discovery_decision_maker, discovery_switch_openness, discovery_completed_at, crm_score)
SELECT id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags, discovery_team_size, discovery_monthly_leads, discovery_current_tool, discovery_lost_deals, discovery_decision_maker, discovery_switch_openness, discovery_completed_at, null
FROM clients WHERE stage = 'lead';

DELETE FROM clients WHERE stage = 'lead';

-- Step 2: Move 630 no-website leads from clients_without_website → clients
INSERT INTO clients (id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags, discovery_team_size, discovery_monthly_leads, discovery_current_tool, discovery_lost_deals, discovery_decision_maker, discovery_switch_openness, discovery_completed_at)
SELECT id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags, discovery_team_size, discovery_monthly_leads, discovery_current_tool, discovery_lost_deals, discovery_decision_maker, discovery_switch_openness, discovery_completed_at
FROM clients_without_website WHERE stage = 'lead';

DELETE FROM clients_without_website WHERE stage = 'lead';

COMMIT;