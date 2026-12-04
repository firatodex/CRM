create table public.money_settings (key text primary key, value text not null);
alter table public.money_settings enable row level security;
insert into public.money_settings values ('ingest_key_sha256','__INGEST_KEY_HASH_NOT_IN_REPO__');