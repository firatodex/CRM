
create or replace function public.trigger_daily_backup()
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  perform net.http_post(
    url := 'https://sqmfeumltrtluchfzhku.supabase.co/functions/v1/daily-backup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-backup-secret', '__BACKUP_SECRET_NOT_IN_REPO__'
    ),
    body := '{}'::jsonb
  );
end;
$$;

-- Run once a day at 2am IST (well before working hours, after the day's
-- final activity has settled) — 20:30 UTC the prior day = 02:00 IST.
select cron.schedule(
  'daily-crm-backup',
  '30 20 * * *',
  $$select public.trigger_daily_backup();$$
);
