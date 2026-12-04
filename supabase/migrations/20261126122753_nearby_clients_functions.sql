create or replace function public.km_between(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns float8 language sql immutable as $$
  select 6371 * 2 * asin(sqrt(power(sin(radians(lat2-lat1)/2),2) + cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lng2-lng1)/2),2)))
$$;

-- Locate clients: town found in their PM Surya Ghar address (latest match in the text wins),
-- sanity-checked against their district; otherwise the district's centre.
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
    select c.id, nullif(c.district,'') manual, td.district,
      lower(coalesce(av.address, ap.address, '')) addr
    from clients c
    left join td on td.id = c.id
    left join addr_by_vendor av on av.v = c.pm_surya_ghar_vendor_id::text
    left join addr_by_phone ap on ap.m = right(regexp_replace(coalesce(c.phone,''),'\D','','g'),10)
    where p_ids is null or c.id = any(p_ids)
  ),
  dc as (select key, lat, lng from geo_places where kind='district'),
  town_hits as (
    select b.id, g.key, g.lat, g.lng,
      row_number() over (partition by b.id order by
        length(b.addr) - strpos(reverse(b.addr), reverse(g.key)) desc, length(g.key) desc) rk
    from base b
    join geo_places g on g.kind='town' and b.addr <> '' and b.addr ~ ('\m' || g.key || '\M')
    left join dc on dc.key = coalesce(b.manual, b.district)
    where dc.key is null
       or km_between(g.lat, g.lng, dc.lat, dc.lng) <= case when b.manual is not null then 70 else 150 end
  ),
  located as (
    select b.id,
      coalesce(t.lat, dc.lat) lat, coalesce(t.lng, dc.lng) lng,
      coalesce(initcap(t.key), coalesce(b.manual, b.district)) place,
      case when t.id is not null then 'town' else 'district' end prec
    from base b
    left join town_hits t on t.id = b.id and t.rk = 1
    left join dc on dc.key = coalesce(b.manual, b.district)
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

-- Nearest active clients to a lead, in km.
create or replace function public.nearby_clients(p_client uuid, p_limit int default 6)
returns table(id uuid, name text, company text, place text, km numeric, accuracy text, products text, won_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform compute_client_geo(array[p_client] || array(select c.id from clients c where c.stage='active'));
  return query
  select c.id, c.name, c.company, g2.place,
    round(km_between(g1.lat, g1.lng, g2.lat, g2.lng)::numeric, 0),
    case when g1.precision='town' and g2.precision='town' then 'town' else 'district' end,
    (select string_agg(distinct d.product_sold, ', ') from deals d where d.client_id = c.id),
    c.won_at
  from client_geo g1
  join clients c on c.stage='active' and c.id <> p_client
  join client_geo g2 on g2.client_id = c.id
  where g1.client_id = p_client
  order by km_between(g1.lat, g1.lng, g2.lat, g2.lng)
  limit p_limit;
end $$;

revoke all on function public.compute_client_geo(uuid[]) from public, anon, authenticated;
grant execute on function public.compute_client_geo(uuid[]) to service_role;
revoke all on function public.nearby_clients(uuid, int) from public, anon;
grant execute on function public.nearby_clients(uuid, int) to authenticated, service_role;