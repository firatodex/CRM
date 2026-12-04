
alter table public.clients add column if not exists won_at timestamptz default null;
-- Backfill the two existing won leads using updated_at as the best available approximation
update public.clients set won_at = updated_at where stage = 'active' and won_at is null;
