
-- Proposal value: the amount quoted in the proposal, visible during follow-up calls
alter table public.clients add column if not exists proposal_value numeric default null;

-- Competitor / objection tracking: sales intelligence fields
alter table public.clients add column if not exists current_solution text default null;
alter table public.clients add column if not exists objection text default null;
