
alter table public.tasks alter column client_id drop not null;
alter table public.tasks add column if not exists title text;
