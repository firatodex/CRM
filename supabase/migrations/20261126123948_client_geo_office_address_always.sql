-- Nearby distances always use the office town from the PM Surya Ghar address.
-- District (manual or portal) is only a fallback when the address has no recognisable Gujarat town.
create or replace function public.compute_client_geo(p_ids uuid[] default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with snap as (
    select * from psg_vendor_snapshots where snapshot_date = (select max(snapshot_date) from psg_vendor_snapshots)
  ),
  addr_by_vendor as (select distinct on (vendor_id) vendor_id::text v, address from snap where coalesce(address,'')<>'' order by vendor_id),
  addr_by_phone  as (select distinct on (m) m, address from (
      select right(regexp_replace(coalesce(mobile,''),'\D','','g'),10) m, address from snap where coalesce(address,'')<>'') x
      where length(m)=10 order by m),
  td as (select (x->>'id')::uuid id, x->>'district' district from jsonb_array_elements(public.territory_data()->'clients') x),
  base as (
    select c.id, coalesce(nullif(c.district,''), td.district) district,
      lower(coalesce(av.address, ap.address, '')) addr
    from clients c
    left join td on td.id = c.id
    left join addr_by_vendor av on av.v = c.pm_surya_ghar_vendor_id::text
    left join addr_by_phone ap on ap.m = right(regexp_replace(coalesce(c.phone,''),'\D','','g'),10)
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