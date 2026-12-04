
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  task_type text not null default 'custom',
  note text,
  due_date date not null,
  due_time text,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index idx_tasks_client_id on public.tasks(client_id);
create index idx_tasks_due_date on public.tasks(due_date) where not done;

alter table public.tasks enable row level security;

create policy "authenticated_full_access_tasks"
on public.tasks
for all
to authenticated
using (true)
with check (true);
