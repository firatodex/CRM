-- Echo/Claude call analysis, one row per reviewed call. New table only; no existing table changes.
create table if not exists public.call_insights (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  contact_log_id uuid references public.contact_log(id) on delete set null,
  call_at timestamptz,
  doc_url text,
  has_plus boolean not null default false,
  plus_reason text,
  main_point_missing boolean not null default false,
  summary text,
  missed_details jsonb not null default '[]'::jsonb,
  lessons jsonb not null default '[]'::jsonb,
  good_parts jsonb not null default '[]'::jsonb,
  bad_parts jsonb not null default '[]'::jsonb,
  pauses jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create unique index if not exists call_insights_doc_url_key on public.call_insights(doc_url) where doc_url is not null;
create index if not exists call_insights_client_idx on public.call_insights(client_id, call_at desc);
alter table public.call_insights enable row level security;
create policy authenticated_full_access_call_insights on public.call_insights
  as permissive for all to authenticated using (true) with check (true);
