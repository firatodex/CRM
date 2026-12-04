create table if not exists public.psg_epc_totals (
  id bigint generated always as identity primary key,
  snapshot_date date not null,
  vendor_id integer not null,
  vendor_name text not null,
  contact_person text,
  mobile text,
  email text,
  address text,
  gujarat_installs integer not null default 0,
  gujarat_capacity_kw numeric not null default 0,
  india_installs integer not null default 0,
  india_capacity_kw numeric not null default 0,
  districts_active integer not null default 0,
  created_at timestamptz not null default now(),
  unique (snapshot_date, vendor_id)
);
create index if not exists psg_epc_totals_rank_idx on public.psg_epc_totals (snapshot_date, gujarat_installs desc);
alter table public.psg_epc_totals enable row level security;
comment on table public.psg_epc_totals is 'One row per Gujarat-registered EPC per snapshot: cumulative installs to date from PM Surya Ghar portal. Monthly installs = difference between snapshots.';