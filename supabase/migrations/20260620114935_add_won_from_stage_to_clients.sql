
alter table public.clients add column if not exists won_from_stage text default null;
-- Backfill the 2 existing wins with our best assumption: proposal, since
-- that's the standard final stage before Active in this pipeline, and we
-- have no stored record of their actual prior stage.
update public.clients set won_from_stage = 'proposal' where stage = 'active' and won_from_stage is null;
