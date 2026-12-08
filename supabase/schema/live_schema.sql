-- ════════════════════════════════════════════════════════════════════════════
-- LIVE SCHEMA SNAPSHOT — Supabase project sqmfeumltrtluchfzhku (public schema)
-- Generated 2026-12-04 from the live database catalog (read-only).
--
-- This is a REFERENCE, not a migration. It shows what actually exists in the
-- database today, including objects that were created outside migrations
-- (the original clients/contact_log tables, the trigger_* cron functions, the
-- cron jobs themselves, and unused tables from an old sales-process experiment).
--
-- Three values are blanked out because they are secrets/keys:
--   __BACKUP_SECRET_NOT_IN_REPO__  (trigger_daily_backup)
--   __ANON_KEY_NOT_IN_REPO__       (trigger_daily_report; public anon key)
-- Do not run this file against the live database.
-- Regenerate it after schema changes (see docs/DATABASE.md).
-- ════════════════════════════════════════════════════════════════════════════


-- ── Tables ──────────────────────────────────────────

create table public.agreements (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  deal_id uuid,
  version integer default 1 not null,
  status text default 'draft'::text not null,
  content jsonb not null,
  token text default replace(replace(encode(gen_random_bytes(24), 'base64'::text), '/'::text, '_'::text), '+'::text, '-'::text) not null,
  expires_at timestamp with time zone,
  sent_at timestamp with time zone,
  emailed_to text,
  viewed_at timestamp with time zone,
  signed_at timestamp with time zone,
  signer_name text,
  signature_png text,
  signer_ip text,
  signer_user_agent text,
  doc_hash text,
  pdf_path text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.all_leads_backup (
  id uuid,
  name text,
  company text,
  business_type text,
  stage text,
  phone text,
  email text,
  notes text,
  next_action text,
  next_action_due date,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  temperature text,
  source text,
  potential_revenue numeric,
  pain_point text,
  website text,
  last_contacted_at timestamp with time zone,
  is_new_pm_surya_lead boolean,
  pm_surya_ghar_notification_time timestamp with time zone,
  pm_surya_ghar_vendor_id uuid,
  tags text[],
  source_table text,
  backed_up_at timestamp with time zone
);

create table public.app_settings (
  key text not null,
  value jsonb not null,
  updated_at timestamp with time zone default now() not null
);

create table public.audit_log (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  action text not null,
  table_name text not null,
  record_id text not null,
  old_value jsonb,
  new_value jsonb,
  created_at timestamp with time zone default now()
);

create table public.backup_clients_parked_20261026 (
  id uuid,
  name text,
  company text,
  business_type text,
  stage text,
  phone text,
  email text,
  notes text,
  next_action text,
  next_action_due date,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  temperature text,
  source text,
  potential_revenue numeric,
  pain_point text,
  website text,
  last_contacted_at timestamp with time zone,
  is_new_pm_surya_lead boolean,
  pm_surya_ghar_notification_time timestamp with time zone,
  pm_surya_ghar_vendor_id uuid,
  tags text[],
  next_action_time text,
  won_at timestamp with time zone,
  won_from_stage text,
  proposal_value numeric,
  current_solution text,
  objection text,
  crm_score integer,
  discovery_team_size text,
  discovery_monthly_leads text,
  discovery_current_tool text,
  discovery_lost_deals text,
  discovery_decision_maker text,
  discovery_switch_openness text,
  discovery_completed_at timestamp with time zone
);

create table public.backup_clients_schedule_20261026 (
  id uuid,
  stage text,
  next_action text,
  next_action_due date,
  notes text,
  tags text[],
  email text,
  updated_at timestamp with time zone
);

create table public.backup_rk_referral_20261026 (
  t text,
  id uuid,
  stage text,
  next_action text,
  next_action_due date,
  notes text,
  tags text[],
  email text,
  parked_row jsonb
);

create table public.client_geo (
  client_id uuid not null,
  lat double precision not null,
  lng double precision not null,
  place text,
  "precision" text not null,
  updated_at timestamp with time zone default now() not null
);

create table public.client_journal (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  category text not null,
  note text not null,
  rating smallint,
  recorded_by uuid default auth.uid(),
  recorded_by_email text default (auth.jwt() ->> 'email'::text),
  created_at timestamp with time zone default now() not null
);

create table public.client_profile (
  client_id uuid not null,
  ease_rating smallint,
  decision_maker text,
  daily_user text,
  work_again text,
  referral text,
  updated_at timestamp with time zone default now() not null
);

create table public.clients (
  id uuid default gen_random_uuid() not null,
  name text not null,
  company text,
  business_type text,
  stage text default 'lead'::text not null,
  phone text,
  email text,
  notes text,
  next_action text,
  next_action_due date,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  temperature text,
  source text,
  potential_revenue numeric,
  pain_point text,
  website text,
  last_contacted_at timestamp with time zone,
  is_new_pm_surya_lead boolean default false,
  pm_surya_ghar_notification_time timestamp with time zone,
  pm_surya_ghar_vendor_id uuid,
  tags text[] default ARRAY[]::text[],
  next_action_time text,
  won_at timestamp with time zone,
  won_from_stage text,
  proposal_value numeric,
  current_solution text,
  objection text,
  discovery_team_size text,
  discovery_monthly_leads text,
  discovery_current_tool text,
  discovery_lost_deals text,
  discovery_decision_maker text,
  discovery_switch_openness text,
  discovery_completed_at timestamp with time zone,
  proposal_sent_at timestamp with time zone,
  gstin text,
  district text
);

create table public.clients_parked (
  id uuid,
  name text,
  company text,
  business_type text,
  stage text,
  phone text,
  email text,
  notes text,
  next_action text,
  next_action_due date,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  temperature text,
  source text,
  potential_revenue numeric,
  pain_point text,
  website text,
  last_contacted_at timestamp with time zone,
  is_new_pm_surya_lead boolean,
  pm_surya_ghar_notification_time timestamp with time zone,
  pm_surya_ghar_vendor_id uuid,
  tags text[],
  next_action_time text,
  won_at timestamp with time zone,
  won_from_stage text,
  proposal_value numeric,
  current_solution text,
  objection text,
  crm_score integer,
  discovery_team_size text,
  discovery_monthly_leads text,
  discovery_current_tool text,
  discovery_lost_deals text,
  discovery_decision_maker text,
  discovery_switch_openness text,
  discovery_completed_at timestamp with time zone
);

create table public.clients_without_website (
  id uuid default gen_random_uuid() not null,
  name text not null,
  company text,
  business_type text,
  stage text default 'lead'::text not null,
  phone text,
  email text,
  notes text,
  next_action text,
  next_action_due date,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  temperature text,
  source text,
  potential_revenue numeric,
  pain_point text,
  website text,
  last_contacted_at timestamp with time zone,
  is_new_pm_surya_lead boolean default false,
  pm_surya_ghar_notification_time timestamp with time zone,
  pm_surya_ghar_vendor_id uuid,
  tags text[] default ARRAY[]::text[],
  discovery_team_size text,
  discovery_monthly_leads text,
  discovery_current_tool text,
  discovery_lost_deals text,
  discovery_decision_maker text,
  discovery_switch_openness text,
  discovery_completed_at timestamp with time zone
);

create table public.contact_log (
  id uuid default uuid_generate_v4() not null,
  client_id uuid not null,
  contacted_at timestamp with time zone default now(),
  method text not null,
  note text,
  progress boolean default false,
  dialed_phone text
);

create table public.customer_health (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  delivery_score integer default 50,
  engagement_score integer default 50,
  payment_score integer default 50,
  usage_score integer default 50,
  satisfaction_score integer default 50,
  is_at_churn_risk boolean default false,
  churn_risk_reason text,
  last_assessment_date timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table public.deal_ownership_history (
  id uuid default gen_random_uuid() not null,
  deal_id uuid not null,
  previous_owner_id uuid,
  new_owner_id uuid not null,
  change_type text not null,
  changed_by uuid not null,
  reason text,
  changed_at timestamp with time zone default now()
);

create table public.deals (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  deal_value numeric default 0 not null,
  payment_type text default 'milestone'::text not null,
  subscription_type text default 'one_time'::text not null,
  subscription_start date,
  subscription_end date,
  renewal_reminder_days integer default 30 not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  product_sold text,
  delivered_at date,
  delivery_status boolean default false,
  deal_owner_id uuid,
  delivery_owner_id uuid,
  implementation_status text default 'not_started'::text,
  deal_assigned_at timestamp with time zone,
  delivery_assigned_at timestamp with time zone,
  assigned_by uuid,
  created_by uuid,
  updated_by uuid,
  delivery_start_date date,
  delivery_target_date date,
  delivery_actual_date date,
  customer_sign_off_date date,
  gst_applicable boolean default true not null,
  gst_rate numeric default 18 not null,
  recurring_amount numeric,
  pricing_model text,
  list_price numeric,
  discount_percent numeric default 0 not null,
  discount_amount numeric default 0 not null,
  net_price numeric,
  monthly_price numeric,
  net_monthly_price numeric,
  billing_cadence text,
  custom_interval_months integer,
  billing_start_date date,
  next_reminder_at date,
  reminder_enabled boolean default false not null,
  currency text default 'INR'::text not null,
  first_month_amount numeric
);

create table public.execution_tasks (
  id uuid default gen_random_uuid() not null,
  lead_id uuid,
  priority integer,
  task_type text,
  estimated_minutes integer,
  scheduled_at timestamp without time zone,
  status text default 'pending'::text,
  carry_forward_count integer default 0,
  created_at timestamp without time zone default now(),
  queue_type text,
  assigned_date date,
  completed_at timestamp without time zone,
  notes text
);

create table public.final_step_clients (
  client_id uuid not null,
  added_at timestamp with time zone default now()
);

create table public.geo_places (
  kind text not null,
  key text not null,
  lat double precision not null,
  lng double precision not null
);

create table public.gst_payments (
  period text not null,
  amount numeric not null,
  paid_at date default CURRENT_DATE not null,
  notes text,
  created_at timestamp with time zone default now() not null
);

create table public.health_history (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  health_score integer,
  health_status text,
  recorded_at timestamp with time zone default now()
);

create table public.implementation_blockers (
  id uuid default gen_random_uuid() not null,
  implementation_id uuid not null,
  title text not null,
  description text,
  severity text not null,
  reported_by uuid,
  assigned_to uuid,
  status text default 'open'::text,
  resolved_date timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table public.implementation_milestones (
  id uuid default gen_random_uuid() not null,
  implementation_id uuid not null,
  name text not null,
  description text,
  target_date date not null,
  actual_date date,
  status text default 'pending'::text,
  owner_id uuid,
  created_at timestamp with time zone default now()
);

create table public.implementation_tasks (
  id uuid default gen_random_uuid() not null,
  implementation_id uuid not null,
  task_name text not null,
  description text,
  owner_id uuid,
  status text default 'pending'::text,
  due_date date,
  completed_date date,
  task_order integer,
  created_at timestamp with time zone default now()
);

create table public.implementations (
  id uuid default gen_random_uuid() not null,
  deal_id uuid not null,
  client_id uuid not null,
  status text default 'not_started'::text not null,
  status_updated_at timestamp with time zone,
  status_updated_by uuid,
  planned_start_date date,
  actual_start_date date,
  planned_end_date date,
  actual_end_date date,
  completion_percentage integer default 0,
  assigned_to uuid not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  updated_by uuid
);

create table public.lead_contacts (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  name text not null,
  designation text,
  phone text,
  notes text,
  created_at timestamp with time zone default now() not null
);

create table public.money_gst_months (
  month text not null,
  collected numeric(12,2) default 0 not null
);

create table public.money_settings (
  key text not null,
  value text not null
);

create table public.money_txns (
  id text default ('m-'::text || replace((gen_random_uuid())::text, '-'::text, ''::text)) not null,
  kind text not null,
  purpose text default 'personal'::text not null,
  amount numeric(12,2) not null,
  gst numeric(12,2) default 0 not null,
  gross numeric(12,2),
  category text default 'Other'::text not null,
  mode text default 'UPI'::text not null,
  date date default ((now() AT TIME ZONE 'Asia/Kolkata'::text))::date not null,
  note text default ''::text not null,
  source text default 'app'::text not null,
  bucket text,
  biz_job text,
  for_month text,
  status text default 'ok'::text not null,
  raw text,
  raw_hash text,
  crm_payment_id uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.onboarding_steps (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  step_order integer default 0 not null,
  step_label text not null,
  due_date date,
  completed boolean default false not null,
  completed_at timestamp with time zone,
  notes text,
  created_at timestamp with time zone default now() not null
);

create table public.payments (
  id uuid default gen_random_uuid() not null,
  deal_id uuid not null,
  label text not null,
  amount numeric default 0 not null,
  due_date date,
  paid boolean default false not null,
  paid_at date,
  notes text,
  created_at timestamp with time zone default now() not null,
  gst_rate numeric,
  is_recurring boolean default false not null,
  kind text,
  period_start date,
  period_end date,
  reminder_sent_at timestamp with time zone,
  gst_amount numeric generated always as (round(((amount * COALESCE(gst_rate, (0)::numeric)) / ((100)::numeric + COALESCE(gst_rate, (0)::numeric))), 2)) stored,
  net_amount numeric generated always as ((amount - round(((amount * COALESCE(gst_rate, (0)::numeric)) / ((100)::numeric + COALESCE(gst_rate, (0)::numeric))), 2))) stored
);

create table public.pipeline_snapshots (
  snapshot_date date not null,
  contacted_count integer not null,
  proposal_count integer not null,
  points integer not null,
  wins_today integer default 0 not null,
  win_points_removed integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  final_step_count integer default 0
);

create table public.pm_surya_ghar_all_vendors (
  id uuid default gen_random_uuid() not null,
  vendor_name text not null,
  contact_person text,
  phone text not null,
  email text,
  state text,
  district text,
  address text,
  portal_sno text,
  status text,
  scraped_at timestamp with time zone default now(),
  added_to_crm boolean default false,
  added_to_crm_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table public.pm_surya_ghar_scan_log (
  id uuid default gen_random_uuid() not null,
  scan_timestamp timestamp with time zone default now(),
  total_vendors_found integer,
  new_vendors_found integer,
  vendors_added_to_crm integer,
  vendors_added_to_archive integer,
  scan_status text,
  error_message text,
  created_at timestamp with time zone default now()
);

create table public.psg_epc_totals (
  id bigint generated always as identity not null,
  snapshot_date date not null,
  vendor_id integer not null,
  vendor_name text not null,
  contact_person text,
  mobile text,
  email text,
  address text,
  gujarat_installs integer default 0 not null,
  gujarat_capacity_kw numeric default 0 not null,
  india_installs integer default 0 not null,
  india_capacity_kw numeric default 0 not null,
  districts_active integer default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table public.psg_vendor_snapshots (
  id bigint generated always as identity not null,
  snapshot_date date not null,
  state text default 'GUJARAT'::text not null,
  district text not null,
  vendor_id integer not null,
  vendor_name text not null,
  contact_person text,
  mobile text,
  email text,
  address text,
  nation_installs integer default 0 not null,
  nation_capacity_kw numeric default 0 not null,
  state_installs integer default 0 not null,
  state_capacity_kw numeric default 0 not null,
  district_installs integer default 0 not null,
  district_capacity_kw numeric default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table public.qual_checks (
  id uuid default gen_random_uuid() not null,
  client_id uuid not null,
  check_key text not null,
  passed boolean not null,
  installs_per_month integer,
  note text,
  recorded_by uuid default auth.uid(),
  recorded_by_email text default (auth.jwt() ->> 'email'::text),
  recorded_at timestamp with time zone default now() not null
);

create table public.settings (
  key text not null,
  value text not null,
  updated_at timestamp without time zone default now()
);

create table public.tasks (
  id uuid default gen_random_uuid() not null,
  client_id uuid,
  task_type text default 'custom'::text not null,
  note text,
  due_date date not null,
  due_time text,
  done boolean default false not null,
  created_at timestamp with time zone default now() not null,
  done_at timestamp with time zone,
  title text
);

create table public.users (
  id uuid default gen_random_uuid() not null,
  email text not null,
  name text not null,
  phone text,
  role text default 'viewer'::text not null,
  department text,
  is_active boolean default true,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  last_login_at timestamp with time zone
);


-- ── Constraints (primary keys, foreign keys, checks) ──────────────────────────────────────────

alter table public.agreements add constraint agreements_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public.agreements add constraint agreements_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id);
alter table public.agreements add constraint agreements_pkey PRIMARY KEY (id);
alter table public.agreements add constraint agreements_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'sent'::text, 'signed'::text, 'cancelled'::text])));
alter table public.agreements add constraint agreements_token_key UNIQUE (token);
alter table public.app_settings add constraint app_settings_pkey PRIMARY KEY (key);
alter table public.audit_log add constraint audit_log_pkey PRIMARY KEY (id);
alter table public.audit_log add constraint audit_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id);
alter table public.client_geo add constraint client_geo_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.client_geo add constraint client_geo_pkey PRIMARY KEY (client_id);
alter table public.client_journal add constraint client_journal_category_check CHECK ((category = ANY (ARRAY['good'::text, 'problem'::text, 'lesson'::text, 'payment'::text, 'people'::text, 'upsell'::text, 'note'::text])));
alter table public.client_journal add constraint client_journal_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public.client_journal add constraint client_journal_note_check CHECK ((length(TRIM(BOTH FROM note)) > 0));
alter table public.client_journal add constraint client_journal_pkey PRIMARY KEY (id);
alter table public.client_journal add constraint client_journal_rating_check CHECK (((rating >= 1) AND (rating <= 5)));
alter table public.client_profile add constraint client_profile_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public.client_profile add constraint client_profile_ease_rating_check CHECK (((ease_rating >= 1) AND (ease_rating <= 5)));
alter table public.client_profile add constraint client_profile_pkey PRIMARY KEY (client_id);
alter table public.client_profile add constraint client_profile_referral_check CHECK ((referral = ANY (ARRAY['yes'::text, 'later'::text, 'no'::text])));
alter table public.client_profile add constraint client_profile_work_again_check CHECK ((work_again = ANY (ARRAY['yes'::text, 'maybe'::text, 'no'::text])));
alter table public.clients_without_website add constraint clients_stage_check CHECK ((stage = ANY (ARRAY['lead'::text, 'contacted'::text, 'proposal'::text, 'active'::text, 'dead'::text])));
alter table public.clients_without_website add constraint clients_with_website_pkey PRIMARY KEY (id);
alter table public.clients add constraint clients_pkey PRIMARY KEY (id);
alter table public.clients add constraint clients_pm_surya_ghar_vendor_id_fkey FOREIGN KEY (pm_surya_ghar_vendor_id) REFERENCES pm_surya_ghar_all_vendors(id);
alter table public.clients add constraint clients_stage_check CHECK ((stage = ANY (ARRAY['lead'::text, 'contacted'::text, 'proposal'::text, 'active'::text, 'dead'::text])));
alter table public.contact_log add constraint contact_log_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.contact_log add constraint contact_log_pkey PRIMARY KEY (id);
alter table public.customer_health add constraint customer_health_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public.customer_health add constraint customer_health_client_id_key UNIQUE (client_id);
alter table public.customer_health add constraint customer_health_pkey PRIMARY KEY (id);
alter table public.deal_ownership_history add constraint deal_ownership_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES users(id);
alter table public.deal_ownership_history add constraint deal_ownership_history_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id);
alter table public.deal_ownership_history add constraint deal_ownership_history_new_owner_id_fkey FOREIGN KEY (new_owner_id) REFERENCES users(id);
alter table public.deal_ownership_history add constraint deal_ownership_history_pkey PRIMARY KEY (id);
alter table public.deal_ownership_history add constraint deal_ownership_history_previous_owner_id_fkey FOREIGN KEY (previous_owner_id) REFERENCES users(id);
alter table public.deals add constraint deals_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES users(id);
alter table public.deals add constraint deals_billing_cadence_check CHECK (((billing_cadence IS NULL) OR (billing_cadence = ANY (ARRAY['1m'::text, '3m'::text, '6m'::text, '12m'::text, 'custom'::text]))));
alter table public.deals add constraint deals_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.deals add constraint deals_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id);
alter table public.deals add constraint deals_custom_interval_months_check CHECK (((custom_interval_months IS NULL) OR (custom_interval_months >= 1)));
alter table public.deals add constraint deals_deal_owner_id_fkey FOREIGN KEY (deal_owner_id) REFERENCES users(id);
alter table public.deals add constraint deals_delivery_owner_id_fkey FOREIGN KEY (delivery_owner_id) REFERENCES users(id);
alter table public.deals add constraint deals_discount_amount_check CHECK ((discount_amount >= (0)::numeric));
alter table public.deals add constraint deals_discount_percent_check CHECK (((discount_percent >= (0)::numeric) AND (discount_percent <= (100)::numeric)));
alter table public.deals add constraint deals_first_month_amount_check CHECK (((first_month_amount IS NULL) OR (first_month_amount >= (0)::numeric)));
alter table public.deals add constraint deals_pkey PRIMARY KEY (id);
alter table public.deals add constraint deals_pricing_model_check CHECK (((pricing_model IS NULL) OR (pricing_model = ANY (ARRAY['one_time'::text, 'recurring'::text]))));
alter table public.deals add constraint deals_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES users(id);
alter table public.execution_tasks add constraint execution_tasks_pkey PRIMARY KEY (id);
alter table public.final_step_clients add constraint final_step_clients_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.final_step_clients add constraint final_step_clients_pkey PRIMARY KEY (client_id);
alter table public.geo_places add constraint geo_places_pkey PRIMARY KEY (kind, key);
alter table public.gst_payments add constraint gst_payments_amount_check CHECK ((amount >= (0)::numeric));
alter table public.gst_payments add constraint gst_payments_period_check CHECK ((period ~ '^\d{4}-\d{2}$'::text));
alter table public.gst_payments add constraint gst_payments_pkey PRIMARY KEY (period);
alter table public.health_history add constraint health_history_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public.health_history add constraint health_history_pkey PRIMARY KEY (id);
alter table public.implementation_blockers add constraint implementation_blockers_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES users(id);
alter table public.implementation_blockers add constraint implementation_blockers_implementation_id_fkey FOREIGN KEY (implementation_id) REFERENCES implementations(id);
alter table public.implementation_blockers add constraint implementation_blockers_pkey PRIMARY KEY (id);
alter table public.implementation_blockers add constraint implementation_blockers_reported_by_fkey FOREIGN KEY (reported_by) REFERENCES users(id);
alter table public.implementation_milestones add constraint implementation_milestones_implementation_id_fkey FOREIGN KEY (implementation_id) REFERENCES implementations(id);
alter table public.implementation_milestones add constraint implementation_milestones_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users(id);
alter table public.implementation_milestones add constraint implementation_milestones_pkey PRIMARY KEY (id);
alter table public.implementation_tasks add constraint implementation_tasks_implementation_id_fkey FOREIGN KEY (implementation_id) REFERENCES implementations(id);
alter table public.implementation_tasks add constraint implementation_tasks_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users(id);
alter table public.implementation_tasks add constraint implementation_tasks_pkey PRIMARY KEY (id);
alter table public.implementations add constraint implementations_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES users(id);
alter table public.implementations add constraint implementations_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id);
alter table public.implementations add constraint implementations_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id);
alter table public.implementations add constraint implementations_deal_id_key UNIQUE (deal_id);
alter table public.implementations add constraint implementations_pkey PRIMARY KEY (id);
alter table public.implementations add constraint implementations_status_updated_by_fkey FOREIGN KEY (status_updated_by) REFERENCES users(id);
alter table public.implementations add constraint implementations_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES users(id);
alter table public.lead_contacts add constraint lead_contacts_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.lead_contacts add constraint lead_contacts_pkey PRIMARY KEY (id);
alter table public.money_gst_months add constraint money_gst_months_pkey PRIMARY KEY (month);
alter table public.money_settings add constraint money_settings_pkey PRIMARY KEY (key);
alter table public.money_txns add constraint money_txns_amount_check CHECK ((amount >= (0)::numeric));
alter table public.money_txns add constraint money_txns_biz_job_check CHECK ((biz_job = ANY (ARRAY['running'::text, 'growth'::text])));
alter table public.money_txns add constraint money_txns_bucket_check CHECK ((bucket = ANY (ARRAY['need'::text, 'want'::text, 'opportunity'::text, 'debt'::text])));
alter table public.money_txns add constraint money_txns_crm_payment_id_key UNIQUE (crm_payment_id);
alter table public.money_txns add constraint money_txns_kind_check CHECK ((kind = ANY (ARRAY['expense'::text, 'income'::text, 'transfer'::text])));
alter table public.money_txns add constraint money_txns_pkey PRIMARY KEY (id);
alter table public.money_txns add constraint money_txns_purpose_check CHECK ((purpose = ANY (ARRAY['business'::text, 'personal'::text])));
alter table public.money_txns add constraint money_txns_raw_hash_key UNIQUE (raw_hash);
alter table public.money_txns add constraint money_txns_status_check CHECK ((status = ANY (ARRAY['ok'::text, 'unsorted'::text])));
alter table public.onboarding_steps add constraint onboarding_steps_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.onboarding_steps add constraint onboarding_steps_pkey PRIMARY KEY (id);
alter table public.payments add constraint payments_deal_id_fkey FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE;
alter table public.payments add constraint payments_kind_check CHECK (((kind IS NULL) OR (kind = ANY (ARRAY['one_time'::text, 'recurring_period'::text, 'adjustment'::text, 'first_month'::text]))));
alter table public.payments add constraint payments_pkey PRIMARY KEY (id);
alter table public.pipeline_snapshots add constraint pipeline_snapshots_pkey PRIMARY KEY (snapshot_date);
alter table public.pm_surya_ghar_all_vendors add constraint pm_surya_ghar_all_vendors_phone_key UNIQUE (phone);
alter table public.pm_surya_ghar_all_vendors add constraint pm_surya_ghar_all_vendors_pkey PRIMARY KEY (id);
alter table public.pm_surya_ghar_scan_log add constraint pm_surya_ghar_scan_log_pkey PRIMARY KEY (id);
alter table public.psg_epc_totals add constraint psg_epc_totals_pkey PRIMARY KEY (id);
alter table public.psg_epc_totals add constraint psg_epc_totals_snapshot_date_vendor_id_key UNIQUE (snapshot_date, vendor_id);
alter table public.psg_vendor_snapshots add constraint psg_vendor_snapshots_pkey PRIMARY KEY (id);
alter table public.psg_vendor_snapshots add constraint psg_vendor_snapshots_snapshot_date_district_vendor_id_key UNIQUE (snapshot_date, district, vendor_id);
alter table public.qual_checks add constraint qual_checks_check_key_check CHECK ((check_key = ANY (ARRAY['P'::text, 'S'::text, 'D'::text, 'M'::text])));
alter table public.qual_checks add constraint qual_checks_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.qual_checks add constraint qual_checks_installs_per_month_check CHECK (((installs_per_month IS NULL) OR (installs_per_month >= 0)));
alter table public.qual_checks add constraint qual_checks_pkey PRIMARY KEY (id);
alter table public.qual_checks add constraint qual_checks_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.settings add constraint settings_pkey PRIMARY KEY (key);
alter table public.tasks add constraint tasks_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
alter table public.tasks add constraint tasks_pkey PRIMARY KEY (id);
alter table public.users add constraint users_email_key UNIQUE (email);
alter table public.users add constraint users_pkey PRIMARY KEY (id);


-- ── Indexes ──────────────────────────────────────────

CREATE INDEX agreements_client_idx ON public.agreements USING btree (client_id, created_at DESC);
CREATE INDEX client_journal_client_idx ON public.client_journal USING btree (client_id, created_at DESC);
CREATE INDEX clients_with_website_is_new_pm_surya_lead_idx ON public.clients_without_website USING btree (is_new_pm_surya_lead);
CREATE INDEX clients_with_website_next_action_due_idx ON public.clients_without_website USING btree (next_action_due);
CREATE INDEX clients_with_website_pm_surya_ghar_vendor_id_idx ON public.clients_without_website USING btree (pm_surya_ghar_vendor_id);
CREATE INDEX clients_with_website_stage_idx ON public.clients_without_website USING btree (stage);
CREATE INDEX clients_with_website_temperature_idx ON public.clients_without_website USING btree (temperature);
CREATE INDEX contact_log_client_dialed_idx ON public.contact_log USING btree (client_id, contacted_at DESC) WHERE (dialed_phone IS NOT NULL);
CREATE INDEX idx_clients_next_action_due ON public.clients USING btree (next_action_due);
CREATE INDEX idx_clients_stage ON public.clients USING btree (stage);
CREATE INDEX idx_clients_temperature ON public.clients USING btree (temperature);
CREATE INDEX idx_contact_log_client ON public.contact_log USING btree (client_id);
CREATE INDEX idx_contact_log_date ON public.contact_log USING btree (contacted_at DESC);
CREATE INDEX idx_deals_client_id ON public.deals USING btree (client_id);
CREATE INDEX idx_deals_recurring_amount ON public.deals USING btree (recurring_amount) WHERE (recurring_amount IS NOT NULL);
CREATE INDEX idx_is_new_pm_surya_lead ON public.clients USING btree (is_new_pm_surya_lead);
CREATE INDEX idx_lead_contacts_client_id ON public.lead_contacts USING btree (client_id);
CREATE INDEX idx_onboarding_client_id ON public.onboarding_steps USING btree (client_id);
CREATE INDEX idx_payments_deal_id ON public.payments USING btree (deal_id);
CREATE INDEX idx_pm_added_to_crm ON public.pm_surya_ghar_all_vendors USING btree (added_to_crm);
CREATE INDEX idx_pm_district ON public.pm_surya_ghar_all_vendors USING btree (district);
CREATE INDEX idx_pm_phone ON public.pm_surya_ghar_all_vendors USING btree (phone);
CREATE INDEX idx_pm_scraped_at ON public.pm_surya_ghar_all_vendors USING btree (scraped_at);
CREATE INDEX idx_pm_state ON public.pm_surya_ghar_all_vendors USING btree (state);
CREATE INDEX idx_pm_surya_vendor_id ON public.clients USING btree (pm_surya_ghar_vendor_id);
CREATE INDEX idx_scan_timestamp ON public.pm_surya_ghar_scan_log USING btree (scan_timestamp);
CREATE INDEX idx_tasks_client_id ON public.tasks USING btree (client_id);
CREATE INDEX idx_tasks_due_date ON public.tasks USING btree (due_date) WHERE (NOT done);
CREATE INDEX money_txns_date_idx ON public.money_txns USING btree (date);
CREATE UNIQUE INDEX psg_by_phone_m ON public.psg_by_phone USING btree (m);
CREATE UNIQUE INDEX psg_by_vendor_id ON public.psg_by_vendor USING btree (vendor_id);
CREATE UNIQUE INDEX psg_district_stats_d ON public.psg_district_stats USING btree (district);
CREATE INDEX psg_epc_totals_rank_idx ON public.psg_epc_totals USING btree (snapshot_date, gujarat_installs DESC);
CREATE INDEX psg_snap_district_idx ON public.psg_vendor_snapshots USING btree (snapshot_date, district, district_installs DESC);
CREATE INDEX psg_snap_vendor_idx ON public.psg_vendor_snapshots USING btree (vendor_id, snapshot_date);
CREATE INDEX qual_checks_client_key_time_idx ON public.qual_checks USING btree (client_id, check_key, recorded_at DESC);


-- ── Views and materialized views ──────────────────────────────────────────

create materialized view public.psg_by_phone as
 SELECT DISTINCT ON (m) m,
    district,
    address
   FROM ( SELECT "right"(regexp_replace(COALESCE(psg_vendor_snapshots.mobile, ''::text), '\D'::text, ''::text, 'g'::text), 10) AS m,
            psg_vendor_snapshots.district,
            psg_vendor_snapshots.address,
            psg_vendor_snapshots.district_installs
           FROM psg_vendor_snapshots
          WHERE (psg_vendor_snapshots.snapshot_date = ( SELECT max(psg_vendor_snapshots_1.snapshot_date) AS max
                   FROM psg_vendor_snapshots psg_vendor_snapshots_1))) x
  WHERE (length(m) = 10)
  ORDER BY m, district_installs DESC NULLS LAST;

create materialized view public.psg_by_vendor as
 SELECT DISTINCT ON ((vendor_id)::text) (vendor_id)::text AS vendor_id,
    district,
    address
   FROM psg_vendor_snapshots
  WHERE (snapshot_date = ( SELECT max(psg_vendor_snapshots_1.snapshot_date) AS max
           FROM psg_vendor_snapshots psg_vendor_snapshots_1))
  ORDER BY (vendor_id)::text, district_installs DESC NULLS LAST;

create materialized view public.psg_district_stats as
 SELECT district,
    count(DISTINCT vendor_id) AS vendors,
    sum(district_installs) AS installs,
    max(snapshot_date) AS snapshot_date
   FROM psg_vendor_snapshots
  WHERE (snapshot_date = ( SELECT max(psg_vendor_snapshots_1.snapshot_date) AS max
           FROM psg_vendor_snapshots psg_vendor_snapshots_1))
  GROUP BY district;

create view public.qual_checks_latest as
 SELECT DISTINCT ON (client_id, check_key) id,
    client_id,
    check_key,
    passed,
    installs_per_month,
    note,
    recorded_by,
    recorded_by_email,
    recorded_at
   FROM qual_checks
  ORDER BY client_id, check_key, recorded_at DESC;


-- ── Functions ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.agreements_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if old.status = 'signed' then
    if new.pdf_path is distinct from old.pdf_path
       and (to_jsonb(new) - 'pdf_path' - 'updated_at') = (to_jsonb(old) - 'pdf_path' - 'updated_at') then
      new.updated_at := now(); return new;
    end if;
    raise exception 'A signed agreement cannot be changed: create a new version instead';
  end if;
  if old.status <> 'draft' and new.content is distinct from old.content then
    raise exception 'Agreement already sent: cancel it and create a new version to change the content';
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled agreement cannot be reopened';
  end if;
  new.updated_at := now();
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.app_secret_status()
 RETURNS TABLE(name text, is_set boolean, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select n, s.id is not null, s.updated_at
  from unnest(array['email_api_key']) n
  left join vault.secrets s on s.name = n
$function$
;

CREATE OR REPLACE FUNCTION public.block_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if coalesce(current_setting('crm.allow_delete', true), '') = 'on' then
    return old;
  end if;
  raise exception 'Deleting from % is blocked: mark clients dead and void payments instead', tg_table_name
    using errcode = 'P0001',
          hint = 'For a deliberate cleanup: begin; set local crm.allow_delete = ''on''; delete ...; commit;';
end $function$
;

CREATE OR REPLACE FUNCTION public.cleanup_on_stage_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.client_installs(p_client uuid)
 RETURNS TABLE(vendor_id integer, vendor_name text, snapshot_date date, gujarat_installs integer, india_installs integer, prev_snapshot_date date, prev_gujarat_installs integer, prev_india_installs integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with phones as (
    select right(regexp_replace(coalesce(phone,''),'\D','','g'),10) m from clients where id = p_client
    union
    select right(regexp_replace(coalesce(phone,''),'\D','','g'),10) from lead_contacts where client_id = p_client
  ),
  latest as (select max(e.snapshot_date) d from psg_epc_totals e),
  prev as (
    select coalesce(
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date <= latest.d - 25),
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date < latest.d)) d
  ),
  hit as (
    select e.* from psg_epc_totals e, latest
    where e.snapshot_date = latest.d
      and right(regexp_replace(coalesce(e.mobile,''),'\D','','g'),10) in (select m from phones where length(m) = 10)
    order by e.gujarat_installs desc
    limit 1
  )
  select h.vendor_id, h.vendor_name, h.snapshot_date, h.gujarat_installs, h.india_installs,
         p.snapshot_date, p.gujarat_installs, p.india_installs
  from hit h
  left join psg_epc_totals p on p.vendor_id = h.vendor_id and p.snapshot_date = (select d from prev)
$function$
;

CREATE OR REPLACE FUNCTION public.compute_client_geo(p_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  with base as (
    select c.id,
      coalesce(nullif(c.district,''), bv.district, bp.district) district,
      lower(coalesce(bv.address, bp.address, '')) addr
    from clients c
    left join psg_by_vendor bv on bv.vendor_id = c.pm_surya_ghar_vendor_id::text
    left join psg_by_phone bp on bp.m = right(regexp_replace(coalesce(c.phone,''),'\D','','g'),10)
    where p_ids is null or c.id = any(p_ids)
  ),
  town_hits as (
    select b.id, g.key, g.lat, g.lng,
      row_number() over (partition by b.id order by
        length(b.addr) - strpos(reverse(b.addr), reverse(g.key)) desc, length(g.key) desc) rk
    from base b
    join geo_places g on g.kind='town' and b.addr <> '' and b.addr ~ ('\m' || g.key || '\M')
  ),
  located as (
    select b.id,
      coalesce(t.lat, dc.lat) lat, coalesce(t.lng, dc.lng) lng,
      coalesce(initcap(t.key), b.district) place,
      case when t.id is not null then 'town' else 'district' end prec
    from base b
    left join town_hits t on t.id = b.id and t.rk = 1
    left join geo_places dc on dc.kind='district' and dc.key = b.district
    where coalesce(t.lat, dc.lat) is not null
  ),
  up as (
    insert into client_geo(client_id, lat, lng, place, precision, updated_at)
    select id, lat, lng, place, prec, now() from located
    on conflict (client_id) do update set lat=excluded.lat, lng=excluded.lng, place=excluded.place, precision=excluded.precision, updated_at=now()
    returning 1
  )
  select count(*) into n from up;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.get_app_secret(p_name text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select decrypted_secret from vault.decrypted_secrets where name = p_name and p_name in ('email_api_key') limit 1
$function$
;

CREATE OR REPLACE FUNCTION public.get_backup_secret()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select decrypted_secret from vault.decrypted_secrets where name = 'backup_secret' limit 1 $function$
;

CREATE OR REPLACE FUNCTION public.get_psg_ingest_token()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select decrypted_secret from vault.decrypted_secrets where name = 'psg_ingest_token' limit 1 $function$
;

CREATE OR REPLACE FUNCTION public.get_telegram_token()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select decrypted_secret from vault.decrypted_secrets where name = 'telegram_token' limit 1
$function$
;

CREATE OR REPLACE FUNCTION public.km_between(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
 RETURNS double precision
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select 6371 * 2 * asin(sqrt(power(sin(radians(lat2-lat1)/2),2) + cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lng2-lng1)/2),2)))
$function$
;

CREATE OR REPLACE FUNCTION public.lead_activity()
 RETURNS TABLE(client_id uuid, installs_added integer, total_installs integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with latest as (select max(e.snapshot_date) d from psg_epc_totals e),
  prev as (
    select coalesce(
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date <= latest.d - 25),
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date < latest.d)) d
  ),
  phones as (
    select c.id cid, right(regexp_replace(coalesce(c.phone,''),'\D','','g'),10) m from clients c where c.stage = 'lead'
    union
    select lc.client_id, right(regexp_replace(coalesce(lc.phone,''),'\D','','g'),10)
    from lead_contacts lc join clients c on c.id = lc.client_id where c.stage = 'lead'
  ),
  cur as (
    select right(regexp_replace(e.mobile,'\D','','g'),10) m, e.vendor_id, e.gujarat_installs
    from psg_epc_totals e, latest where e.snapshot_date = latest.d and e.mobile is not null
  ),
  hit as (
    select distinct on (p.cid) p.cid, cur.vendor_id, cur.gujarat_installs
    from phones p join cur on cur.m = p.m
    where length(p.m) = 10
    order by p.cid, cur.gujarat_installs desc
  )
  select h.cid, (h.gujarat_installs - pv.gujarat_installs)::int, h.gujarat_installs::int
  from hit h
  left join psg_epc_totals pv on pv.vendor_id = h.vendor_id and pv.snapshot_date = (select d from prev)
$function$
;

CREATE OR REPLACE FUNCTION public.list_backup_tables()
 RETURNS TABLE(table_name text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select t.table_name::text
  from information_schema.tables t
  where t.table_schema = 'public'
    and t.table_type = 'BASE TABLE'
  order by t.table_name;
$function$
;

CREATE OR REPLACE FUNCTION public.money_sync_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cname text; g numeric; gr numeric;
begin
  if tg_op = 'DELETE' or not coalesce(new.paid,false) or coalesce(new.amount,0) <= 0 or new.paid_at is null then
    update money_txns set note = note || ' [CHECK: unpaid/removed in CRM]'
      where crm_payment_id = coalesce(new.id, old.id) and note not like '%[CHECK%';
    return coalesce(new, old);
  end if;
  select c.name into cname from deals d left join clients c on c.id = d.client_id where d.id = new.deal_id;
  g := coalesce(new.gst_amount,0); gr := new.amount;
  insert into money_txns (id, kind, purpose, amount, gst, gross, category, mode, date, note, source, crm_payment_id)
  values ('crm-' || new.id, 'income', 'business', round(gr - g, 2), g, gr,
          case when new.label ~* '(month|fee|lead gen|retainer)' then 'Retainer' else 'Client payment' end,
          'Bank', new.paid_at, coalesce(initcap(cname),'Client') || ' — ' || coalesce(new.label,''), 'crm', new.id)
  on conflict (id) do update set amount = excluded.amount, gst = excluded.gst, gross = excluded.gross,
          date = excluded.date, crm_payment_id = excluded.crm_payment_id;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.money_touch()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin new.updated_at := now(); return new; end $function$
;

CREATE OR REPLACE FUNCTION public.nearby_clients(p_client uuid, p_limit integer DEFAULT 6)
 RETURNS TABLE(id uuid, name text, company text, place text, km numeric, accuracy text, products text, won_at timestamp with time zone, app_user boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform compute_client_geo(array[p_client] || array(
    select c.id from clients c left join client_geo g on g.client_id = c.id
    where c.stage = 'active' and g.client_id is null));
  return query
  select c.id, c.name, c.company, g2.place,
    round(km_between(g1.lat, g1.lng, g2.lat, g2.lng)::numeric, 0),
    case when g1.precision='town' and g2.precision='town' then 'town' else 'district' end,
    (select string_agg(distinct d.product_sold, ', ') from deals d where d.client_id = c.id),
    c.won_at,
    ('app-user' = any(coalesce(c.tags,'{}')))
      or exists (select 1 from deals d where d.client_id = c.id and d.product_sold ~* 'crm|opscraft|software|inventory|lms')
  from client_geo g1
  join clients c on c.stage='active' and c.id <> p_client
  join client_geo g2 on g2.client_id = c.id
  where g1.client_id = p_client
  order by km_between(g1.lat, g1.lng, g2.lat, g2.lng)
  limit p_limit;
end $function$
;

CREATE OR REPLACE FUNCTION public.payments_default_gst_rate()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.gst_rate is null then
    select case when d.gst_applicable then coalesce(d.gst_rate, 18) else 0 end
      into new.gst_rate
      from public.deals d where d.id = new.deal_id;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.refresh_psg_lookups()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  refresh materialized view concurrently public.psg_by_phone;
  refresh materialized view concurrently public.psg_by_vendor;
  refresh materialized view concurrently public.psg_district_stats;
end $function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_app_secret(p_name text, p_value text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare sid uuid;
begin
  if p_name not in ('email_api_key') then raise exception 'Unknown secret %', p_name; end if;
  if coalesce(trim(p_value), '') = '' then raise exception 'Empty value'; end if;
  select id into sid from vault.secrets where name = p_name;
  if sid is null then
    perform vault.create_secret(trim(p_value), p_name, 'Set from the CRM Settings tab');
  else
    perform vault.update_secret(sid, trim(p_value));
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.set_proposal_sent_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.stage = 'proposal' AND (OLD.stage IS DISTINCT FROM 'proposal') AND NEW.proposal_sent_at IS NULL THEN
    NEW.proposal_sent_at = NOW();
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.territory_data()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with alt as (
    select distinct on (lc.client_id) lc.client_id, bp.district
    from lead_contacts lc join psg_by_phone bp on bp.m = right(regexp_replace(coalesce(lc.phone,''),'\D','','g'),10)
    order by lc.client_id
  ),
  cl as (
    select c.id, c.stage,
      coalesce(nullif(c.district,''), bv.district, bp.district, a.district) as district,
      case when nullif(c.district,'') is not null then 'manual' else 'portal' end as how
    from clients c
    left join psg_by_vendor bv on bv.vendor_id = c.pm_surya_ghar_vendor_id::text
    left join psg_by_phone bp on bp.m = right(regexp_replace(coalesce(c.phone,''),'\D','','g'),10)
    left join alt a on a.client_id = c.id
  )
  select jsonb_build_object(
    'snapshot_date', (select max(snapshot_date) from psg_district_stats),
    'clients', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'district', district, 'how', how, 'stage', stage)) from cl where district is not null), '[]'::jsonb),
    'districts', coalesce((select jsonb_agg(jsonb_build_object('district', district, 'vendors', vendors, 'installs', installs)) from psg_district_stats), '[]'::jsonb)
  )
$function$
;

CREATE OR REPLACE FUNCTION public.trigger_assign_daily_leads()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM net.http_post(
    url := 'https://sqmfeumltrtluchfzhku.supabase.co/functions/v1/assign-daily-leads',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trigger_daily_backup()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
begin
  perform net.http_post(
    url := 'https://sqmfeumltrtluchfzhku.supabase.co/functions/v1/daily-backup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-backup-secret', public.get_backup_secret()
    ),
    body := '{}'::jsonb
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.trigger_daily_report()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
begin
  perform net.http_post(
    url := 'https://sqmfeumltrtluchfzhku.supabase.co/functions/v1/daily_report',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'Authorization','Bearer __ANON_KEY_NOT_IN_REPO__'
    ),
    body := '{}'::jsonb
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.trigger_evening_reminder()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM net.http_post(
    url := 'https://sqmfeumltrtluchfzhku.supabase.co/functions/v1/evening-reminder',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trigger_telegram_bot()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM net.http_post(
    url := 'https://sqmfeumltrtluchfzhku.supabase.co/functions/v1/telegram-bot',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;


-- ── Triggers ──────────────────────────────────────────

CREATE TRIGGER agreements_guard BEFORE UPDATE ON public.agreements FOR EACH ROW EXECUTE FUNCTION agreements_guard();
CREATE TRIGGER clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER money_sync_payment AFTER INSERT OR DELETE OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION money_sync_payment();
CREATE TRIGGER money_txns_touch BEFORE UPDATE ON public.money_txns FOR EACH ROW EXECUTE FUNCTION money_touch();
CREATE TRIGGER no_delete_agreements BEFORE DELETE ON public.agreements FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER no_delete_client_journal BEFORE DELETE ON public.client_journal FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER no_delete_client_profile BEFORE DELETE ON public.client_profile FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER no_delete_clients BEFORE DELETE ON public.clients FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER no_delete_deals BEFORE DELETE ON public.deals FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER no_delete_payments BEFORE DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION block_delete();
CREATE TRIGGER payments_default_gst_rate BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION payments_default_gst_rate();
CREATE TRIGGER trg_cleanup_on_stage_change AFTER UPDATE OF stage ON public.clients FOR EACH ROW EXECUTE FUNCTION cleanup_on_stage_change();
CREATE TRIGGER trg_set_proposal_sent_at BEFORE UPDATE OF stage ON public.clients FOR EACH ROW EXECUTE FUNCTION set_proposal_sent_at();


-- ── Row level security ──────────────────────────────────────────

alter table public.agreements enable row level security;
alter table public.all_leads_backup enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_log enable row level security;
alter table public.backup_clients_parked_20261026 enable row level security;
alter table public.backup_clients_schedule_20261026 enable row level security;
alter table public.backup_rk_referral_20261026 enable row level security;
alter table public.client_geo enable row level security;
alter table public.client_journal enable row level security;
alter table public.client_profile enable row level security;
alter table public.clients enable row level security;
alter table public.clients_parked enable row level security;
alter table public.clients_without_website enable row level security;
alter table public.contact_log enable row level security;
alter table public.customer_health enable row level security;
alter table public.deal_ownership_history enable row level security;
alter table public.deals enable row level security;
alter table public.execution_tasks enable row level security;
alter table public.final_step_clients enable row level security;
alter table public.geo_places enable row level security;
alter table public.gst_payments enable row level security;
alter table public.health_history enable row level security;
alter table public.implementation_blockers enable row level security;
alter table public.implementation_milestones enable row level security;
alter table public.implementation_tasks enable row level security;
alter table public.implementations enable row level security;
alter table public.lead_contacts enable row level security;
alter table public.money_gst_months enable row level security;
alter table public.money_settings enable row level security;
alter table public.money_txns enable row level security;
alter table public.onboarding_steps enable row level security;
alter table public.payments enable row level security;
alter table public.pipeline_snapshots enable row level security;
alter table public.pm_surya_ghar_all_vendors enable row level security;
alter table public.pm_surya_ghar_scan_log enable row level security;
alter table public.psg_epc_totals enable row level security;
alter table public.psg_vendor_snapshots enable row level security;
alter table public.qual_checks enable row level security;
alter table public.settings enable row level security;
alter table public.tasks enable row level security;
alter table public.users enable row level security;


-- ── RLS policies ──────────────────────────────────────────

create policy authenticated_full_access_agreements on public.agreements as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_app_settings on public.app_settings as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_client_profile on public.client_profile as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_clients on public.clients as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_contact_log on public.contact_log as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_deals on public.deals as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_final_step_clients on public.final_step_clients as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_gst_payments on public.gst_payments as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_lead_contacts on public.lead_contacts as permissive for ALL to authenticated using (true) with check (true);
create policy "owner all" on public.money_gst_months as permissive for ALL to authenticated using ((auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid)) with check ((auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid));
create policy "owner all" on public.money_txns as permissive for ALL to authenticated using ((auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid)) with check ((auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid));
create policy authenticated_full_access_onboarding_steps on public.onboarding_steps as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_payments on public.payments as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_pipeline_snapshots on public.pipeline_snapshots as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_qual_checks on public.qual_checks as permissive for ALL to authenticated using (true) with check (true);
create policy authenticated_full_access_tasks on public.tasks as permissive for ALL to authenticated using (true) with check (true);
create policy journal_insert on public.client_journal as permissive for INSERT to authenticated with check (true);
create policy journal_read on public.client_journal as permissive for SELECT to authenticated using (true);


-- ── Scheduled jobs (pg_cron) ──────────────────────────────────────────

select cron.schedule('assign-daily-leads', '30 0 * * 1-5', 'SELECT trigger_assign_daily_leads();');
select cron.schedule('daily-crm-backup', '30 20 * * *', 'select public.trigger_daily_backup();');
select cron.schedule('daily-report-6am', '30 0 * * *', 'select trigger_daily_report();');
select cron.schedule('evening-reminder-weekday', '0,15,30,45 11-16 * * 1-5', 'SELECT trigger_evening_reminder();');
select cron.schedule('evening-reminder-weekend', '0,15,30,45 2-16 * * 0,6', 'SELECT trigger_evening_reminder();');
select cron.schedule('refresh-psg-lookups-nightly', '0 21 * * *', ' select public.refresh_psg_lookups(); select public.compute_client_geo(); ');
