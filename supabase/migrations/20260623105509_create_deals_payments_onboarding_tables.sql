
-- Deals: one per won client, master record for a closed sale
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  deal_value numeric not null default 0,
  payment_type text not null default 'milestone', -- 'milestone' | 'monthly' | 'lump_sum'
  subscription_type text not null default 'one_time', -- 'one_time' | 'annual' | 'monthly'
  subscription_start date default null,
  subscription_end date default null,
  renewal_reminder_days int not null default 30,
  notes text default null,
  created_at timestamptz not null default now()
);

-- Payments: individual instalments / milestones per deal
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  label text not null,
  amount numeric not null default 0,
  due_date date default null,
  paid boolean not null default false,
  paid_at date default null,
  notes text default null,
  created_at timestamptz not null default now()
);

-- Onboarding steps: post-sale milestones per won client
create table if not exists public.onboarding_steps (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  step_order int not null default 0,
  step_label text not null,
  due_date date default null,
  completed boolean not null default false,
  completed_at timestamptz default null,
  notes text default null,
  created_at timestamptz not null default now()
);

-- RLS
alter table public.deals enable row level security;
alter table public.payments enable row level security;
alter table public.onboarding_steps enable row level security;

create policy "authenticated_full_access_deals"
  on public.deals for all to authenticated using (true) with check (true);
create policy "authenticated_full_access_payments"
  on public.payments for all to authenticated using (true) with check (true);
create policy "authenticated_full_access_onboarding_steps"
  on public.onboarding_steps for all to authenticated using (true) with check (true);

-- Indexes for performance
create index if not exists idx_deals_client_id on public.deals(client_id);
create index if not exists idx_payments_deal_id on public.payments(deal_id);
create index if not exists idx_onboarding_client_id on public.onboarding_steps(client_id);
