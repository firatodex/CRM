-- Read the backup secret and the PSG ingest token from Supabase Vault instead of
-- hardcoding them (same pattern as get_telegram_token). SCHEMA ONLY.
-- The two Vault entries ('backup_secret', 'psg_ingest_token') are created separately
-- (data step, values copied from the live functions; not stored in git).

create or replace function public.get_backup_secret()
 returns text language sql stable security definer set search_path to ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'backup_secret' limit 1 $$;

create or replace function public.get_psg_ingest_token()
 returns text language sql stable security definer set search_path to ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'psg_ingest_token' limit 1 $$;

revoke all on function public.get_backup_secret() from public, anon, authenticated;
revoke all on function public.get_psg_ingest_token() from public, anon, authenticated;
grant execute on function public.get_backup_secret() to service_role;
grant execute on function public.get_psg_ingest_token() to service_role;

-- Nightly backup call now sends the secret from Vault.
create or replace function public.trigger_daily_backup()
 returns void language plpgsql security definer
 set search_path to 'public', 'extensions', 'pg_temp'
as $function$
begin
  perform net.http_post(
    url := 'https://sqmfeumltrtluchfzhku.supabase.co/functions/v1/daily-backup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-backup-secret', public.get_backup_secret()
    ),
    body := '{}'::jsonb
  );
end;
$function$;

-- Anyone with the public app key could fire the Telegram morning report; only cron needs it.
revoke execute on function public.trigger_daily_report() from public, anon, authenticated;
