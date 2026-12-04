create or replace function public.get_telegram_token() returns text
language sql security definer set search_path = '' stable as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'telegram_token' limit 1
$$;
revoke all on function public.get_telegram_token() from public, anon, authenticated;
grant execute on function public.get_telegram_token() to service_role;