drop function if exists public.nearby_clients(uuid, int);
create function public.nearby_clients(p_client uuid, p_limit int default 6)
returns table(id uuid, name text, company text, place text, km numeric, accuracy text, products text, won_at timestamptz, app_user boolean)
language plpgsql security definer set search_path = public as $$
begin
  perform compute_client_geo(array[p_client] || array(select c.id from clients c where c.stage='active'));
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