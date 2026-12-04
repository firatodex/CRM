
-- Lead contacts: multiple people per lead, each with name, designation, phone.
-- The primary contact already lives on clients (name/phone/email) — this table
-- holds additional contacts (owner, partner, office manager, etc.) so you know
-- exactly who you're talking to when someone picks up.
create table if not exists public.lead_contacts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  designation text default null,  -- Owner, Partner, Manager, Office staff, etc.
  phone text default null,
  notes text default null,
  created_at timestamptz not null default now()
);

create index if not exists idx_lead_contacts_client_id on public.lead_contacts(client_id);

alter table public.lead_contacts enable row level security;
create policy "authenticated_full_access_lead_contacts"
  on public.lead_contacts for all to authenticated
  using (true) with check (true);
