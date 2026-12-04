create table if not exists public.geo_places (
  kind text not null,          -- 'town' (GeoNames, name normalised to lowercase ascii) or 'district' (map centre)
  key text not null,
  lat double precision not null,
  lng double precision not null,
  primary key (kind, key)
);
alter table public.geo_places enable row level security;

create table if not exists public.client_geo (
  client_id uuid primary key references public.clients(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  place text,                  -- town matched from the address, or district name
  precision text not null,     -- 'town' or 'district'
  updated_at timestamptz not null default now()
);
alter table public.client_geo enable row level security;