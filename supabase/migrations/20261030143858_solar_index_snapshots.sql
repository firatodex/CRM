create table if not exists public.psg_vendor_snapshots (
  id bigint generated always as identity primary key,
  snapshot_date date not null,
  state text not null default 'GUJARAT',
  district text not null,
  vendor_id integer not null,
  vendor_name text not null,
  contact_person text,
  mobile text,
  email text,
  address text,
  nation_installs integer not null default 0,
  nation_capacity_kw numeric not null default 0,
  state_installs integer not null default 0,
  state_capacity_kw numeric not null default 0,
  district_installs integer not null default 0,
  district_capacity_kw numeric not null default 0,
  created_at timestamptz not null default now(),
  unique (snapshot_date, district, vendor_id)
);
create index if not exists psg_snap_district_idx on public.psg_vendor_snapshots (snapshot_date, district, district_installs desc);
create index if not exists psg_snap_vendor_idx on public.psg_vendor_snapshots (vendor_id, snapshot_date);
alter table public.psg_vendor_snapshots enable row level security;