-- PM Surya Ghar installs for one lead, for the lead screen.
-- Matches the lead's phone and its extra contacts' phones (last 10 digits) to the
-- latest psg_epc_totals snapshot; if several vendors match, the one with the most
-- Gujarat installs wins. "Previous" is the latest snapshot at least 25 days older
-- (else the latest older one), so latest − previous ≈ last month's installs.
-- psg tables have RLS with no policy, hence security definer (same as territory_data).
create or replace function public.client_installs(p_client uuid)
returns table(vendor_id integer, vendor_name text, snapshot_date date, gujarat_installs integer, india_installs integer,
              prev_snapshot_date date, prev_gujarat_installs integer, prev_india_installs integer)
language sql security definer set search_path = public stable as $$
  with phones as (
    select right(regexp_replace(coalesce(phone,''),'\D','','g'),10) m from clients where id = p_client
    union
    select right(regexp_replace(coalesce(phone,''),'\D','','g'),10) from lead_contacts where client_id = p_client
  ),
  latest as (select max(e.snapshot_date) d from psg_epc_totals e),
  prev as (
    select coalesce(
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date <= latest.d - 25),
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date < latest.d)) d
  ),
  hit as (
    select e.* from psg_epc_totals e, latest
    where e.snapshot_date = latest.d
      and right(regexp_replace(coalesce(e.mobile,''),'\D','','g'),10) in (select m from phones where length(m) = 10)
    order by e.gujarat_installs desc
    limit 1
  )
  select h.vendor_id, h.vendor_name, h.snapshot_date, h.gujarat_installs, h.india_installs,
         p.snapshot_date, p.gujarat_installs, p.india_installs
  from hit h
  left join psg_epc_totals p on p.vendor_id = h.vendor_id and p.snapshot_date = (select d from prev)
$$;
revoke all on function public.client_installs(uuid) from public, anon;
grant execute on function public.client_installs(uuid) to authenticated, service_role;