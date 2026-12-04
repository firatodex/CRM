create table public.money_txns (
  id text primary key default ('m-' || replace(gen_random_uuid()::text,'-','')),
  kind text not null check (kind in ('expense','income','transfer')),
  purpose text not null default 'personal' check (purpose in ('business','personal')),
  amount numeric(12,2) not null check (amount >= 0),
  gst numeric(12,2) not null default 0,
  gross numeric(12,2),
  category text not null default 'Other',
  mode text not null default 'UPI',
  date date not null default (now() at time zone 'Asia/Kolkata')::date,
  note text not null default '',
  source text not null default 'app',
  bucket text check (bucket in ('need','want','opportunity','debt')),
  biz_job text check (biz_job in ('running','growth')),
  for_month text,
  status text not null default 'ok' check (status in ('ok','unsorted')),
  raw text,
  raw_hash text unique,
  crm_payment_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.money_txns (date);
create table public.money_gst_months (month text primary key, collected numeric(12,2) not null default 0);

alter table public.money_txns enable row level security;
alter table public.money_gst_months enable row level security;
create policy "owner all" on public.money_txns for all to authenticated
  using (auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid)
  with check (auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid);
create policy "owner all" on public.money_gst_months for all to authenticated
  using (auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid)
  with check (auth.uid() = '8ef1a9f3-de14-4605-8508-1e7c9f8d9dc3'::uuid);

create or replace function public.money_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger money_txns_touch before update on public.money_txns for each row execute function public.money_touch();

-- CRM payments flow in automatically (income excl. GST, GST kept separate)
create or replace function public.money_sync_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare cname text; g numeric; gr numeric;
begin
  if tg_op = 'DELETE' or not coalesce(new.paid,false) or coalesce(new.amount,0) <= 0 or new.paid_at is null then
    update money_txns set note = note || ' [CHECK: unpaid/removed in CRM]'
      where crm_payment_id = coalesce(new.id, old.id) and note not like '%[CHECK%';
    return coalesce(new, old);
  end if;
  select c.name into cname from deals d left join clients c on c.id = d.client_id where d.id = new.deal_id;
  g := coalesce(new.gst_amount,0); gr := new.amount;
  insert into money_txns (id, kind, purpose, amount, gst, gross, category, mode, date, note, source, crm_payment_id)
  values ('crm-' || new.id, 'income', 'business', round(gr - g, 2), g, gr,
          case when new.label ~* '(month|fee|lead gen|retainer)' then 'Retainer' else 'Client payment' end,
          'Bank', new.paid_at, coalesce(initcap(cname),'Client') || ' — ' || coalesce(new.label,''), 'crm', new.id)
  on conflict (id) do update set amount = excluded.amount, gst = excluded.gst, gross = excluded.gross,
          date = excluded.date, crm_payment_id = excluded.crm_payment_id;
  return new;
end $$;
create trigger money_sync_payment after insert or update or delete on public.payments
  for each row execute function public.money_sync_payment();
revoke execute on function public.money_sync_payment() from public, anon, authenticated;