-- Data is never deleted: block DELETE on clients, deals and payments.
-- Clients are marked dead (stage = 'dead'); payments are voided (amount 0, paid, "Void — …").
-- Blocking clients also blocks the ON DELETE CASCADE wipe of their deals, payments,
-- contact log, tasks, etc. Blocking payments also stops a deal delete from taking its payments.
--
-- Deliberate one-off cleanup (SQL editor / service role only; the app cannot run SET):
--   begin;
--   set local crm.allow_delete = 'on';
--   delete from ... ;
--   commit;
-- SET LOCAL ends with the transaction, so the guard can't be left switched off.

create or replace function public.block_delete()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if coalesce(current_setting('crm.allow_delete', true), '') = 'on' then
    return old;
  end if;
  raise exception 'Deleting from % is blocked: mark clients dead and void payments instead', tg_table_name
    using errcode = 'P0001',
          hint = 'For a deliberate cleanup: begin; set local crm.allow_delete = ''on''; delete ...; commit;';
end $function$;

create trigger no_delete_clients  before delete on public.clients  for each row execute function public.block_delete();
create trigger no_delete_deals    before delete on public.deals    for each row execute function public.block_delete();
create trigger no_delete_payments before delete on public.payments for each row execute function public.block_delete();
