alter table public.clients add column if not exists district text;
comment on column public.clients.district is 'Manual district override for the Territory map; when null the district comes from PM Surya Ghar portal data';

create or replace function public.territory_data() returns jsonb
language sql security definer set search_path = public stable as $$
  with snap as (
    select * from psg_vendor_snapshots
    where snapshot_date = (select max(snapshot_date) from psg_vendor_snapshots)
  ),
  by_phone as (
    select distinct on (m) m, district from (
      select right(regexp_replace(coalesce(mobile,''),'\D','','g'),10) m, district, district_installs from snap
    ) x where length(m) = 10 order by m, district_installs desc nulls last
  ),
  by_vendor as (
    select distinct on (vendor_id) vendor_id, district from snap order by vendor_id, district_installs desc nulls last
  ),
  alt as (
    select distinct on (lc.client_id) lc.client_id, bp.district
    from lead_contacts lc join by_phone bp on bp.m = right(regexp_replace(coalesce(lc.phone,''),'\D','','g'),10)
    order by lc.client_id
  ),
  cl as (
    select c.id,
      coalesce(nullif(c.district,''), bv.district, bp.district, a.district) as district,
      case when nullif(c.district,'') is not null then 'manual' else 'portal' end as how
    from clients c
    left join by_vendor bv on bv.vendor_id::text = c.pm_surya_ghar_vendor_id::text
    left join by_phone bp on bp.m = right(regexp_replace(coalesce(c.phone,''),'\D','','g'),10)
    left join alt a on a.client_id = c.id
  )
  select jsonb_build_object(
    'snapshot_date', (select max(snapshot_date) from snap),
    'clients', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'district', district, 'how', how)) from cl where district is not null), '[]'::jsonb),
    'districts', coalesce((select jsonb_agg(jsonb_build_object('district', district, 'vendors', vendors, 'installs', installs)) from (
       select district, count(distinct vendor_id) vendors, sum(district_installs) installs from snap group by district) d), '[]'::jsonb)
  )
$$;
revoke all on function public.territory_data() from public, anon;
grant execute on function public.territory_data() to authenticated, service_role;