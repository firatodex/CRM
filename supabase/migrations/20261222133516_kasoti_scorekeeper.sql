-- Kasoti (opener experiment) + Scorekeeper (sealed predictions). New tables only; nothing existing is changed.
create table public.kasoti_state (
  id boolean primary key default true check (id),
  running boolean not null default false,
  round integer not null default 1,
  started_at timestamptz,
  stopped_reason text
);
insert into public.kasoti_state default values;

create table public.kasoti_openers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  line text not null,
  idea text,
  status text not null default 'active' check (status in ('active','retired')),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  retired_reason text
);
insert into public.kasoti_openers (code, line, idea) values
  ('A', 'Hello sir, are you looking for a CRM for {company}?', 'Current opener. Easy to answer with a plain no.'),
  ('B', 'Hello sir, {company} mein file sabse zyada kahan atakti hai?', 'Asks where work gets stuck, so "not required" does not fit as an answer.');

create table public.kasoti_trials (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique references public.clients(id) on delete cascade,
  opener_id uuid not null references public.kasoti_openers(id),
  round integer not null,
  band text not null,
  assigned_at timestamptz not null default now(),
  outcome text check (outcome in ('flat_no','neutral','interested','excluded')),
  contact_log_id uuid references public.contact_log(id) on delete set null,
  reason text,
  used_line text not null default 'unknown' check (used_line in ('yes','no','unknown')),
  judged_at timestamptz
);
create index kasoti_trials_opener_idx on public.kasoti_trials(opener_id);

create table public.kasoti_checks (
  id bigint generated always as identity primary key,
  round integer not null,
  checkpoint integer not null,
  detail jsonb not null,
  decision text not null,
  created_at timestamptz not null default now(),
  unique (round, checkpoint)
);

create table public.agent_predictions (
  id bigint generated always as identity primary key,
  agent text not null,
  client_id uuid not null references public.clients(id) on delete cascade,
  score numeric not null,
  reason text,
  made_at timestamptz not null default now(),
  unique (agent, client_id)
);

-- Sealed: never edited, and only accepted before the first conversation is judged.
create function public.seal_agent_prediction() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op <> 'INSERT' then raise exception 'Predictions are sealed'; end if;
  if exists (select 1 from kasoti_trials t where t.client_id = new.client_id and t.outcome is not null) then
    raise exception 'Too late: this conversation is already judged';
  end if;
  new.made_at := now();
  return new;
end $$;
create trigger seal_agent_prediction before insert or update on public.agent_predictions
  for each row execute function public.seal_agent_prediction();

alter table public.kasoti_state enable row level security;
alter table public.kasoti_openers enable row level security;
alter table public.kasoti_trials enable row level security;
alter table public.kasoti_checks enable row level security;
alter table public.agent_predictions enable row level security;
create policy kasoti_state_read on public.kasoti_state for select to authenticated using (true);
create policy kasoti_openers_read on public.kasoti_openers for select to authenticated using (true);
create policy kasoti_trials_read on public.kasoti_trials for select to authenticated using (true);
create policy kasoti_checks_read on public.kasoti_checks for select to authenticated using (true);
create policy agent_predictions_read on public.agent_predictions for select to authenticated using (true);

-- Gives each never-contacted lead due today one opener, balanced inside company-size bands, ties random.
create function public.kasoti_assign() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; v_opener uuid; v_round int; v_n int := 0;
begin
  select round into v_round from kasoti_state where running;
  if v_round is null or (select count(*) from kasoti_openers where status = 'active') < 2 then return 0; end if;
  for r in
    select c.id, a.installs_added, a.total_installs,
      case when a.total_installs is null then 'unknown' when a.total_installs < 300 then 'under 300'
           when a.total_installs < 1000 then '300-999' else '1000+' end band
    from clients c left join lead_activity() a on a.client_id = c.id
    where c.stage = 'lead' and c.last_contacted_at is null
      and c.next_action_due = (now() at time zone 'Asia/Kolkata')::date
      and not exists (select 1 from contact_log l where l.client_id = c.id)
      and not exists (select 1 from kasoti_trials t where t.client_id = c.id)
    order by random()
  loop
    select o.id into v_opener from kasoti_openers o
      left join kasoti_trials t on t.opener_id = o.id and t.round = v_round and t.band = r.band
      where o.status = 'active' group by o.id order by count(t.id), random() limit 1;
    insert into kasoti_trials (client_id, opener_id, round, band) values (r.id, v_opener, v_round, r.band);
    if r.total_installs is not null then
      insert into agent_predictions (agent, client_id, score, reason)
      values ('size_rule', r.id, greatest(coalesce(r.installs_added,0),0) * sqrt(greatest(r.total_installs,0)),
              'Daily list ranking: installs added last month x sqrt(total installs)')
      on conflict do nothing;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- What the nightly judge reads. The opener is left out on purpose, so the judging is blind.
create view public.kasoti_to_judge with (security_invoker = true) as
  select t.id trial_id, t.client_id, c.company, c.name, c.stage,
    (select jsonb_agg(jsonb_build_object('log_id', l.id, 'at', l.contacted_at, 'method', l.method, 'note', l.note) order by l.contacted_at)
     from contact_log l where l.client_id = t.client_id and l.contacted_at >= t.assigned_at) logs
  from kasoti_trials t join clients c on c.id = t.client_id
  where t.outcome is null
    and exists (select 1 from contact_log l where l.client_id = t.client_id and l.contacted_at >= t.assigned_at);

create function public.kasoti_record(p_trial uuid, p_log uuid, p_outcome text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update kasoti_trials t set outcome = p_outcome, contact_log_id = p_log, reason = p_reason, judged_at = now()
  where t.id = p_trial and t.outcome is null
    and exists (select 1 from contact_log l where l.id = p_log and l.client_id = t.client_id and l.contacted_at >= t.assigned_at);
  if not found then raise exception 'Trial already judged, or the log is not from this trial'; end if;
end $$;

create view public.kasoti_scoreboard with (security_invoker = true) as
  select o.code, o.line, o.status, t.round, count(t.id) assigned,
    count(*) filter (where t.outcome in ('flat_no','neutral','interested')) conversations,
    count(*) filter (where t.outcome = 'flat_no') flat_no,
    count(*) filter (where t.outcome = 'neutral') neutral,
    count(*) filter (where t.outcome = 'interested') interested,
    count(*) filter (where t.used_line = 'no') line_not_used,
    count(*) filter (where c.stage = 'active') clients_won
  from kasoti_openers o join kasoti_trials t on t.opener_id = o.id join clients c on c.id = t.client_id
  group by o.code, o.line, o.status, t.round;

-- Fixed-rule decision. Looks only at 30, 40 ... 100 conversations per opener; needs 97% odds.
create function public.kasoti_decide() returns jsonb
language plpgsql security definer set search_path = public as $$
declare s kasoti_state; x record; y record; v_n int; v_cp int; pa float8; pb float8; z float8; p float8;
  v_dec text; v_loser uuid; v_detail jsonb; k record;
begin
  select * into s from kasoti_state;
  if not s.running then return jsonb_build_object('decision','not running','reason',s.stopped_reason); end if;
  if s.started_at < now() - interval '60 days' then
    select count(*) n, count(*) filter (where outcome = 'flat_no') f into k
      from kasoti_trials where outcome in ('flat_no','neutral','interested') and judged_at > now() - interval '30 days';
    if k.n >= 30 and k.f::float8 / k.n >= 0.45 then
      update kasoti_state set running = false, stopped_reason = format('60 days passed and flat no is still %s%% (needed under 45%%)', round(100.0 * k.f / k.n));
      return jsonb_build_object('decision','killed','flat_no',k.f,'conversations',k.n);
    end if;
  end if;
  if (select count(*) from kasoti_openers where status='active') <> 2 then return jsonb_build_object('decision','needs challenger'); end if;
  create temp table if not exists _k (id uuid, code text, n int, f int) on commit drop;
  truncate _k;
  insert into _k select o.id, o.code, count(t.id), count(t.id) filter (where t.outcome='flat_no')
    from kasoti_openers o left join kasoti_trials t on t.opener_id=o.id and t.round=s.round and t.outcome in ('flat_no','neutral','interested')
    where o.status='active' group by o.id, o.code;
  select * into x from _k order by code limit 1;
  select * into y from _k order by code desc limit 1;
  v_n := least(x.n, y.n); v_cp := least((v_n / 10) * 10, 100);
  v_detail := jsonb_build_object(x.code, jsonb_build_object('conversations',x.n,'flat_no',x.f), y.code, jsonb_build_object('conversations',y.n,'flat_no',y.f));
  if v_cp < 30 or exists (select 1 from kasoti_checks where round=s.round and checkpoint=v_cp) then
    return jsonb_build_object('decision','waiting','next_check_at',case when v_cp < 30 then 30 else v_cp + 10 end) || v_detail;
  end if;
  pa := (x.f+1.0)/(x.n+2); pb := (y.f+1.0)/(y.n+2);
  z := (pa-pb)/sqrt(pa*(1-pa)/(x.n+3) + pb*(1-pb)/(y.n+3));
  p := 0.5*erfc(-z/sqrt(2.0));  -- odds that the second opener gets fewer flat no's
  if p > 0.97 then v_loser := x.id; v_dec := y.code||' wins';
  elsif p < 0.03 then v_loser := y.id; v_dec := x.code||' wins';
  elsif v_cp >= 100 then v_loser := y.id; v_dec := 'no clear difference: keeping '||x.code;
  else v_dec := 'keep testing'; end if;
  v_detail := v_detail || jsonb_build_object('odds_'||y.code||'_better', round(p::numeric,3));
  insert into kasoti_checks (round, checkpoint, detail, decision) values (s.round, v_cp, v_detail, v_dec);
  if v_loser is not null then
    update kasoti_openers set status='retired', retired_at=now(), retired_reason=v_dec where id=v_loser;
    update kasoti_state set round = round + 1;
  end if;
  return jsonb_build_object('decision',v_dec,'checkpoint',v_cp) || v_detail;
end $$;

create function public.kasoti_add_challenger(p_line text, p_idea text) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if (select count(*) from kasoti_openers where status='active') <> 1 then raise exception 'A challenger is only added when one opener is active'; end if;
  select chr(65 + count(*)::int) into v_code from kasoti_openers;
  insert into kasoti_openers (code, line, idea) values (v_code, p_line, p_idea);
  return v_code;
end $$;

-- Scorekeeper: does a higher score really mean more interest? Top third vs bottom third, verdict after 100 conversations.
create view public.scorekeeper with (security_invoker = true) as
  with j as (
    select p.agent, (t.outcome='interested')::int hit, ntile(3) over (partition by p.agent order by p.score desc, p.client_id) third
    from agent_predictions p join kasoti_trials t on t.client_id=p.client_id
    where t.outcome in ('flat_no','neutral','interested')
  ), a as (
    select agent, count(*) conversations, avg(hit) filter (where third=1) top_rate, avg(hit) filter (where third=3) bottom_rate from j group by agent
  )
  select agent, conversations, round(100*top_rate,1) top_third_pct, round(100*bottom_rate,1) bottom_third_pct,
    case when conversations < 100 then 'waiting: '||conversations||' of 100'
         when top_rate > 0 and top_rate >= 1.5*bottom_rate then 'keep' else 'fire' end verdict
  from a;

revoke all on public.kasoti_state, public.kasoti_openers, public.kasoti_trials, public.kasoti_checks, public.agent_predictions,
  public.kasoti_to_judge, public.kasoti_scoreboard, public.scorekeeper from anon;
revoke execute on function public.kasoti_assign(), public.kasoti_decide(), public.kasoti_record(uuid,uuid,text,text),
  public.kasoti_add_challenger(text,text), public.seal_agent_prediction() from public, anon, authenticated;

-- 6:15 AM IST on weekdays, after the 6:00 AM daily list. Does nothing while kasoti_state.running is false.
select cron.schedule('kasoti-assign', '45 0 * * 1-5', 'select public.kasoti_assign();');
