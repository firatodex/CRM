-- Precomputed PM Surya Ghar lookups (latest snapshot), so the lead screen's District / Nearby
-- features don't scan the whole snapshot on every open. Refreshed nightly by pg_cron.
create materialized view public.psg_by_phone as
  select distinct on (m) m, district, address
  from (
    select right(regexp_replace(coalesce(mobile,''),'\D','','g'),10) m, district, address, district_installs
    from public.psg_vendor_snapshots
    where snapshot_date = (select max(snapshot_date) from public.psg_vendor_snapshots)
  ) x
  where length(m) = 10
  order by m, district_installs desc nulls last;
create unique index psg_by_phone_m on public.psg_by_phone (m);

create materialized view public.psg_by_vendor as
  select distinct on (vendor_id) vendor_id::text as vendor_id, district, address
  from public.psg_vendor_snapshots
  where snapshot_date = (select max(snapshot_date) from public.psg_vendor_snapshots)
  order by vendor_id, district_installs desc nulls last;
create unique index psg_by_vendor_id on public.psg_by_vendor (vendor_id);

create materialized view public.psg_district_stats as
  select district, count(distinct vendor_id) vendors, sum(district_installs) installs, max(snapshot_date) snapshot_date
  from public.psg_vendor_snapshots
  where snapshot_date = (select max(snapshot_date) from public.psg_vendor_snapshots)
  group by district;
create unique index psg_district_stats_d on public.psg_district_stats (district);

-- Not exposed to the app directly (functions read them as owner)
revoke all on public.psg_by_phone, public.psg_by_vendor, public.psg_district_stats from anon, authenticated;

create or replace function public.refresh_psg_lookups() returns void
language plpgsql security definer set search_path = public as $$
begin
  refresh materialized view concurrently public.psg_by_phone;
  refresh materialized view concurrently public.psg_by_vendor;
  refresh materialized view concurrently public.psg_district_stats;
end $$;
revoke all on function public.refresh_psg_lookups() from public, anon, authenticated;