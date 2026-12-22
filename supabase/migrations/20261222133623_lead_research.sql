-- Investigator: public business facts about a lead, gathered before the first call. New table only.
create table public.lead_research (
  client_id uuid primary key references public.clients(id) on delete cascade,
  match text not null check (match in ('sure','likely','not_found')),
  decision_maker text,
  headline text,
  hook text,
  facts jsonb not null default '[]'::jsonb,
  researched_at timestamptz not null default now()
);
alter table public.lead_research enable row level security;
create policy lead_research_read on public.lead_research for select to authenticated using (true);
revoke all on public.lead_research from anon;

create view public.leads_to_research with (security_invoker = true) as
  select c.id client_id, c.company, c.name contact_name, c.website, a.installs_added, a.total_installs,
    (select e.address from psg_epc_totals e where right(regexp_replace(e.mobile,'\D','','g'),10) = right(regexp_replace(c.phone,'\D','','g'),10)
     order by e.snapshot_date desc limit 1) address
  from clients c left join lead_activity() a on a.client_id = c.id
  where c.stage = 'lead' and c.last_contacted_at is null
    and c.next_action_due = (now() at time zone 'Asia/Kolkata')::date
    and not exists (select 1 from lead_research r where r.client_id = c.id);
revoke all on public.leads_to_research from anon;
