CREATE TABLE all_leads_backup AS
SELECT id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags,
  'clients' AS source_table,
  NOW() AS backed_up_at
FROM clients
UNION ALL
SELECT id, name, company, business_type, stage, phone, email, notes, next_action, next_action_due, created_at, updated_at, temperature, source, potential_revenue, pain_point, website, last_contacted_at, is_new_pm_surya_lead, pm_surya_ghar_notification_time, pm_surya_ghar_vendor_id, tags,
  'clients_with_website' AS source_table,
  NOW() AS backed_up_at
FROM clients_with_website;