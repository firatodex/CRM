
alter function public.update_updated_at() set search_path = public, pg_temp;
alter function public.trigger_daily_report() set search_path = public, extensions, pg_temp;
