
create table public.pipeline_snapshots (
  snapshot_date date primary key,
  contacted_count int not null,
  proposal_count int not null,
  points int not null,
  wins_today int not null default 0,
  win_points_removed int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.pipeline_snapshots enable row level security;

create policy "authenticated_full_access_pipeline_snapshots"
on public.pipeline_snapshots
for all
to authenticated
using (true)
with check (true);
