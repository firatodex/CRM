create or replace function public.territory_data() returns jsonb
language sql security definer set search_path = public stable as $$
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
$$;
revoke all on function public.territory_data() from public, anon;
grant execute on function public.territory_data() to authenticated, service_role;

create or replace function public.compute_client_geo(p_ids uuid[] default null) returns int
language plpgsql security definer set search_path = public as $$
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
end $$;
revoke all on function public.compute_client_geo(uuid[]) from public, anon, authenticated;
grant execute on function public.compute_client_geo(uuid[]) to service_role;

-- Nearest active clients: locate only this lead (plus any active client never located);
-- everyone else is refreshed by the nightly job.
create or replace function public.nearby_clients(p_client uuid, p_limit int default 6)
returns table(id uuid, name text, company text, place text, km numeric, accuracy text, products text, won_at timestamptz, app_user boolean)
language plpgsql security definer set search_path = public as $$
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
end $$;
revoke all on function public.nearby_clients(uuid, int) from public, anon;
grant execute on function public.nearby_clients(uuid, int) to authenticated, service_role;

-- Nightly 02:30 IST: refresh portal lookups, then re-locate every client
select cron.schedule('refresh-psg-lookups-nightly', '0 21 * * *',
  $c$ select public.refresh_psg_lookups(); select public.compute_client_geo(); $c$);