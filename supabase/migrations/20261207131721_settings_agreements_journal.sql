-- Settings tab, client agreements (scope + terms, signed by the client) and the company journal.

-- 1. Settings: one row per key, JSON value. Secrets (API keys) are NOT stored here: see set_app_secret().
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create policy authenticated_full_access_app_settings on public.app_settings
  as permissive for all to authenticated using (true) with check (true);

-- 2. Agreements: scope + commercials + terms sent to the client to read, agree and finger-sign.
create table public.agreements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id),
  deal_id uuid references public.deals(id),
  version integer not null default 1,
  status text not null default 'draft' check (status in ('draft','sent','signed','cancelled')),
  content jsonb not null,
  token text not null unique default replace(replace(encode(extensions.gen_random_bytes(24), 'base64'), '/', '_'), '+', '-'),
  expires_at timestamptz,
  sent_at timestamptz,
  emailed_to text,
  viewed_at timestamptz,
  signed_at timestamptz,
  signer_name text,
  signature_png text,
  signer_ip text,
  signer_user_agent text,
  doc_hash text,
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agreements_client_idx on public.agreements (client_id, created_at desc);
alter table public.agreements enable row level security;
create policy authenticated_full_access_agreements on public.agreements
  as permissive for all to authenticated using (true) with check (true);

-- Content can change only while draft; a signed agreement never changes again
-- (except recording its PDF path). Changing scope later = a new version.
create or replace function public.agreements_guard()
returns trigger language plpgsql set search_path to 'public' as $function$
begin
  if old.status = 'signed' then
    if new.pdf_path is distinct from old.pdf_path
       and (to_jsonb(new) - 'pdf_path' - 'updated_at') = (to_jsonb(old) - 'pdf_path' - 'updated_at') then
      new.updated_at := now(); return new;
    end if;
    raise exception 'A signed agreement cannot be changed: create a new version instead';
  end if;
  if old.status <> 'draft' and new.content is distinct from old.content then
    raise exception 'Agreement already sent: cancel it and create a new version to change the content';
  end if;
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled agreement cannot be reopened';
  end if;
  new.updated_at := now();
  return new;
end $function$;
create trigger agreements_guard before update on public.agreements
  for each row execute function public.agreements_guard();
create trigger no_delete_agreements before delete on public.agreements
  for each row execute function public.block_delete();

-- 3. Company journal: what we learn about a client after the win. Append-only.
create table public.client_journal (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id),
  category text not null check (category in ('good','problem','lesson','payment','people','upsell','note')),
  note text not null check (length(trim(note)) > 0),
  rating smallint check (rating between 1 and 5),
  recorded_by uuid default auth.uid(),
  recorded_by_email text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now()
);
create index client_journal_client_idx on public.client_journal (client_id, created_at desc);
alter table public.client_journal enable row level security;
create policy journal_read on public.client_journal as permissive for select to authenticated using (true);
create policy journal_insert on public.client_journal as permissive for insert to authenticated with check (true);
create trigger no_delete_client_journal before delete on public.client_journal
  for each row execute function public.block_delete();

-- Client profile card (one row per client, editable)
create table public.client_profile (
  client_id uuid primary key references public.clients(id),
  ease_rating smallint check (ease_rating between 1 and 5),
  decision_maker text,
  daily_user text,
  work_again text check (work_again in ('yes','maybe','no')),
  referral text check (referral in ('yes','later','no')),
  updated_at timestamptz not null default now()
);
alter table public.client_profile enable row level security;
create policy authenticated_full_access_client_profile on public.client_profile
  as permissive for all to authenticated using (true) with check (true);
create trigger no_delete_client_profile before delete on public.client_profile
  for each row execute function public.block_delete();

-- 4. Secrets entered in the Settings tab go to Vault. The app can set them and see
-- whether they are set, never read them back. Edge functions read them (service role).
create or replace function public.set_app_secret(p_name text, p_value text)
returns void language plpgsql security definer set search_path to '' as $function$
declare sid uuid;
begin
  if p_name not in ('email_api_key') then raise exception 'Unknown secret %', p_name; end if;
  if coalesce(trim(p_value), '') = '' then raise exception 'Empty value'; end if;
  select id into sid from vault.secrets where name = p_name;
  if sid is null then
    perform vault.create_secret(trim(p_value), p_name, 'Set from the CRM Settings tab');
  else
    perform vault.update_secret(sid, trim(p_value));
  end if;
end $function$;
revoke all on function public.set_app_secret(text, text) from public, anon;
grant execute on function public.set_app_secret(text, text) to authenticated;

create or replace function public.app_secret_status()
returns table(name text, is_set boolean, updated_at timestamptz)
language sql stable security definer set search_path to '' as $function$
  select n, s.id is not null, s.updated_at
  from unnest(array['email_api_key']) n
  left join vault.secrets s on s.name = n
$function$;
revoke all on function public.app_secret_status() from public, anon;
grant execute on function public.app_secret_status() to authenticated;

create or replace function public.get_app_secret(p_name text)
returns text language sql stable security definer set search_path to '' as $function$
  select decrypted_secret from vault.decrypted_secrets where name = p_name and p_name in ('email_api_key') limit 1
$function$;
revoke all on function public.get_app_secret(text) from public, anon, authenticated;
grant execute on function public.get_app_secret(text) to service_role;

-- 5. Private storage for signed agreement PDFs (written by the edge function, read by the app)
insert into storage.buckets (id, name, public) values ('agreements', 'agreements', false)
  on conflict (id) do nothing;
create policy agreements_pdf_read on storage.objects as permissive for select to authenticated
  using (bucket_id = 'agreements');