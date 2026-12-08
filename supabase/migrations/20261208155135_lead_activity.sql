-- Last month's PM Surya Ghar installs for every lead, to sort the Lead column (busiest first).
-- Same matching as client_installs(): the lead's phone and its extra contacts' phones
-- (last 10 digits) against the latest snapshot; if several vendors match, the one with the
-- most Gujarat installs wins. "Last month" = latest minus the latest snapshot at least
-- 25 days older (else the latest older one), exactly what the lead screen shows.
create or replace function public.lead_activity()
returns table(client_id uuid, installs_added integer, total_installs integer)
language sql security definer set search_path = public stable as $$
  with latest as (select max(e.snapshot_date) d from psg_epc_totals e),
  prev as (
    select coalesce(
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date <= latest.d - 25),
      (select max(e.snapshot_date) from psg_epc_totals e, latest where e.snapshot_date < latest.d)) d
  ),
  phones as (
    select c.id cid, right(regexp_replace(coalesce(c.phone,''),'\D','','g'),10) m from clients c where c.stage = 'lead'
    union
    select lc.client_id, right(regexp_replace(coalesce(lc.phone,''),'\D','','g'),10)
    from lead_contacts lc join clients c on c.id = lc.client_id where c.stage = 'lead'
  ),
  cur as (
    select right(regexp_replace(e.mobile,'\D','','g'),10) m, e.vendor_id, e.gujarat_installs
    from psg_epc_totals e, latest where e.snapshot_date = latest.d and e.mobile is not null
  ),
  hit as (
    select distinct on (p.cid) p.cid, cur.vendor_id, cur.gujarat_installs
    from phones p join cur on cur.m = p.m
    where length(p.m) = 10
    order by p.cid, cur.gujarat_installs desc
  )
  select h.cid, (h.gujarat_installs - pv.gujarat_installs)::int, h.gujarat_installs::int
  from hit h
  left join psg_epc_totals pv on pv.vendor_id = h.vendor_id and pv.snapshot_date = (select d from prev)
$$;
revoke all on function public.lead_activity() from public, anon;
grant execute on function public.lead_activity() to authenticated, service_role;