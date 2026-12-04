-- PSDM qualification checks (new Discovery tab experiment).
-- Append-only history: a new row each time a check is recorded; the UI never updates or deletes rows.
-- Separate from the old clients.discovery_* / pain_point columns, which are left untouched.

create table public.qual_checks (
  id                 uuid primary key default gen_random_uuid(),
  client_id          uuid not null references public.clients(id) on delete cascade,
  check_key          text not null check (check_key in ('P','S','D','M')),
  passed             boolean not null,
  installs_per_month integer check (installs_per_month is null or installs_per_month >= 0), -- S only
  note               text,
  recorded_by        uuid default auth.uid() references auth.users(id) on delete set null,
  recorded_by_email  text default (auth.jwt() ->> 'email'),  -- shown on the card as "who recorded it"
  recorded_at        timestamptz not null default now()
);

create index qual_checks_client_key_time_idx
  on public.qual_checks (client_id, check_key, recorded_at desc);

-- Same access as clients: logged-in users only
alter table public.qual_checks enable row level security;
create policy authenticated_full_access_qual_checks on public.qual_checks
  for all to authenticated using (true) with check (true);

-- Latest entry per (client, check)
create view public.qual_checks_latest with (security_invoker = true) as
  select distinct on (client_id, check_key) *
  from public.qual_checks
  order by client_id, check_key, recorded_at desc;
grant select on public.qual_checks_latest to authenticated;
