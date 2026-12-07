-- Daily lead picker: uncontacted, unassigned leads ranked by installs added
-- between the two latest PM Surya Ghar snapshots.
-- Priority 1: added > 30 and total Gujarat installs <= 2000 (small/mid EPCs), busiest first.
-- Priority 2: everyone else, busiest first; leads with no portal match last, random order.
create or replace function public.pick_daily_leads(p_limit int)
returns table (id uuid, installs_added int, total_installs int)
language sql
stable
security definer
set search_path = public
as $$
  with d as (
    select max(snapshot_date) as cur,
           (select max(snapshot_date) from psg_epc_totals
             where snapshot_date < (select max(snapshot_date) from psg_epc_totals)) as prev
    from psg_epc_totals
  ),
  g as (
    select right(regexp_replace(b.mobile, '\D', '', 'g'), 10) as p,
           max(b.gujarat_installs - coalesce(a.gujarat_installs, 0))::int as added,
           max(b.gujarat_installs)::int as tot
    from d
    join psg_epc_totals b on b.snapshot_date = d.cur
    left join psg_epc_totals a on a.vendor_id = b.vendor_id and a.snapshot_date = d.prev
    where b.mobile is not null
    group by 1
  )
  select c.id, g.added, g.tot
  from clients c
  left join g on g.p = right(regexp_replace(c.phone, '\D', '', 'g'), 10)
  where c.stage = 'lead'
    and c.last_contacted_at is null
    and c.next_action_due is null
  order by (coalesce(g.added, 0) > 30 and coalesce(g.tot, 0) <= 2000) desc,
           g.added desc nulls last,
           random()
  limit p_limit;
$$;

revoke all on function public.pick_daily_leads(int) from public, anon, authenticated;
grant execute on function public.pick_daily_leads(int) to service_role;
