
insert into public.pipeline_snapshots (snapshot_date, contacted_count, proposal_count, points, wins_today, win_points_removed)
with first_contact as (
  select client_id, min(date(contacted_at at time zone 'Asia/Kolkata')) as d
  from public.contact_log group by client_id
),
dead_with_history as (
  select c.id, date(c.updated_at at time zone 'Asia/Kolkata') as died_on
  from public.clients c
  where c.stage = 'dead' and c.id in (select client_id from first_contact)
),
won_leads as (
  select id, date(won_at at time zone 'Asia/Kolkata') as won_on
  from public.clients where won_at is not null
),
proposal_entries as (
  select id, date(updated_at at time zone 'Asia/Kolkata') as entered_on
  from public.clients where stage = 'proposal'
),
days as (
  select generate_series(
    (select min(d) from first_contact),
    current_date - interval '1 day',
    '1 day'::interval
  )::date as day
),
daily as (
  select
    d.day,
    coalesce((select count(*) from first_contact fc where fc.d = d.day), 0) as new_contacted,
    coalesce((select count(*) from dead_with_history dh where dh.died_on = d.day), 0) as died,
    -- Flat 24-point deduction per win (3 proposals' worth, since roughly
    -- 1 in 3 proposals converts) — a fixed, explainable number for now,
    -- to be redesigned with a concrete formula once more data exists.
    coalesce((select count(*) * 24 from won_leads w where w.won_on = d.day), 0) as won_points,
    coalesce((select count(*) from won_leads w where w.won_on = d.day), 0) as wins_count,
    coalesce((select count(*) from proposal_entries p where p.entered_on = d.day), 0) as new_proposals
  from days d
),
running as (
  select
    day,
    sum(new_contacted) over (order by day) as cum_contacted,
    sum(died) over (order by day) as cum_dead,
    sum(won_points) over (order by day) as cum_won_points,
    sum(new_proposals) over (order by day) as cum_proposals,
    wins_count, won_points
  from daily
)
select
  day,
  greatest(0, cum_contacted - cum_dead - cum_won_points)::int,
  cum_proposals::int,
  greatest(0, (cum_contacted - cum_dead - cum_won_points) + cum_proposals * 7)::int,
  wins_count::int,
  won_points::int
from running
order by day;
