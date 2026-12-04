-- OpsCraft CRM — GST & Recurring Billing Support
-- Adds GSTIN capture on clients, GST rate/applicability on deals,
-- per-payment GST override, and recurring billing amount (steady-state
-- amount from the 2nd cycle onward for monthly/annual subscription deals).
-- Safe to run multiple times (additive, IF NOT EXISTS guarded).

alter table clients add column if not exists gstin text;

alter table deals add column if not exists gst_applicable boolean not null default true;
alter table deals add column if not exists gst_rate numeric not null default 18;
alter table deals add column if not exists recurring_amount numeric;

alter table payments add column if not exists gst_rate numeric;
alter table payments add column if not exists is_recurring boolean not null default false;

create index if not exists idx_deals_recurring_amount on deals(recurring_amount) where recurring_amount is not null;

comment on column deals.gst_rate is 'GST % applied to this deal''s payments unless a payment overrides it';
comment on column deals.recurring_amount is 'Steady-state recurring charge (pre-GST) from the 2nd billing cycle onward, for monthly/annual subscription deals. Null = same as deal_value each cycle.';
comment on column payments.gst_rate is 'Overrides deals.gst_rate for this payment specifically. Null = use the deal''s rate.';
comment on column payments.is_recurring is 'True if this payment row represents a recurring subscription charge (vs a one-off milestone payment).';
