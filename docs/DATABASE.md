# Database (Supabase project `sqmfeumltrtluchfzhku`)

## What's in the repo

| Path | What it is |
|---|---|
| `supabase/migrations/*.sql` | All migrations recorded in the live database (`supabase_migrations.schema_migrations`), copied byte-for-byte on 2026-12-04 and checked against the database with an MD5 checksum. File names match the live version numbers, so `supabase db push` will not re-run them. |
| `supabase/schema/live_schema.sql` | Snapshot of everything in the `public` schema: tables, constraints, indexes, views, functions, triggers, RLS, policies and cron jobs. Generated from the live catalog and checksum-verified. **Reference only — do not run it.** |
| `docs/archive/old-repo-migrations/` | The 9 migration files the repo had before 2026-12-04. Their version numbers never matched the live database; superseded by `supabase/migrations/`. |
| `docs/archive/schema.sql`, `PHASE1_MIGRATIONS.sql`, `rls_policies.sql` | Older hand-written schema files. Out of date — history only. |

### Values blanked out in the repo

These secrets appear in the live database but are replaced with placeholders in git:

| Placeholder | Where | Real value lives in |
|---|---|---|
| `__BACKUP_SECRET_NOT_IN_REPO__` | old migration `20260620190449` only (history) | Vault `backup_secret` |
| `__INGEST_KEY_HASH_NOT_IN_REPO__` | migration `20261123125155` (`money_settings`) | `money_settings` row |
| `__ANON_KEY_NOT_IN_REPO__` | `trigger_daily_report()` (snapshot only) | live SQL function (public anon key) |

**Secrets in Vault** (read only by `service_role` through a getter function):
`telegram_token` → `get_telegram_token()`, `backup_secret` → `get_backup_secret()`,
`psg_ingest_token` → `get_psg_ingest_token()`. Since 2026-12-04 every edge function in the
repo can be deployed as-is. To rotate a secret, update it in Vault (`vault.update_secret`) —
for the PSG token, also update the scraper that sends `x-ingest-token`.

## How to change the schema

1. Write a new file `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql`.
2. Keep **schema changes and data updates in separate migrations**.
3. Get the SQL reviewed (Afzal approves before anything touches production).
4. Apply it (Supabase MCP `apply_migration` with the same name, or `supabase db push`).
5. Regenerate `supabase/schema/live_schema.sql` (see below) and commit both together.

Never run ad-hoc DDL in the SQL editor — that is how the repo and the database drifted apart.

### Regenerating the snapshot

The snapshot was produced with catalog queries (`pg_get_functiondef`, `pg_get_constraintdef`,
`pg_get_viewdef`, `pg_policies`, `cron.job`, …), one section per object type, sorted by name.
With database credentials you can instead use `supabase db dump --schema public` — but then
blank out the secrets listed above before committing.

## Things worth knowing

- **Row level security is on for every table.** Tables with no policy are reachable only by
  the service role (edge functions), not by the app.
- **The app never deletes payments or clients.** The `×` on adjustment rows voids the row
  (amount 0, paid, `Void — …`) and the client "Mark dead" button sets `stage = 'dead'`.
- **Deletes are blocked in the database** (since 2026-12-04, migration
  `20261204232425_block_deletes_clients_deals_payments`): a `BEFORE DELETE` trigger on
  `clients`, `deals` and `payments` raises an error for everyone — app, edge functions,
  SQL editor. Because a client delete would cascade (`ON DELETE CASCADE`) to its deals,
  payments, contact log, tasks, lead contacts, qual checks and geo row, this also protects
  all of those. For a deliberate one-off cleanup, switch the guard off for one transaction
  only (the app cannot do this):

  ```sql
  begin;
  set local crm.allow_delete = 'on';
  delete from payments where id = '…';
  commit;
  ```
- **Legacy tables still in the database** (kept, not deleted). Nothing in the code reads:
  `all_leads_backup`, `backup_*_20261026`, `clients_parked`, `clients_without_website`,
  `pm_surya_ghar_all_vendors`, `pm_surya_ghar_scan_log`, `execution_tasks`, `audit_log`,
  `health_history`, `implementation_tasks/_milestones/_blockers`, `settings`.
- **Tables with RLS and no policy** (`users`, `customer_health`, `implementations`,
  `deal_ownership_history`) are unreachable from the app. The Team, Delivery and Health
  screens that used them were removed on 2026-12-04; the tables and their rows are kept.
- Legacy `discovery_*` / `pain_point` columns on `clients` must not be touched; PSDM checks
  live in `qual_checks` (append-only) + `qual_checks_latest`.
- **Settings tab** (`app_settings`, one JSON value per key): `company`, `email` (provider, from
  address — no secrets), `agreement_defaults`, `agreement_terms` ({version, text}; a changed text
  is saved as the next version) and `product_templates`. The email **API key** goes to Vault
  (`email_api_key`) through `set_app_secret()`; the app can only see whether it is set
  (`app_secret_status()`), the `agreements` edge function reads it with `get_app_secret()`
  (service role only).
- **Agreements** (`agreements`): scope + commercials + terms frozen in `content` (jsonb). A trigger
  (`agreements_guard`) allows edits only while `draft`; once `sent` the content is locked, and a
  `signed` row never changes again except for `pdf_path`. Changing scope = withdraw (`cancelled`)
  and create the next `version`. Signed PDFs are in the private Storage bucket `agreements`
  (readable by logged-in users through signed URLs). The public page `/agree/<token>` needs no login.
- **Company journal**: `client_journal` is append-only (insert + read policies only, deletes
  blocked); `client_profile` is one editable row per client. The Lessons page lists every entry.
- Deletes are also blocked on `agreements`, `client_journal` and `client_profile`.
- The lead screen's **PM Surya Ghar** block calls `client_installs(client_id)`: it matches the
  lead's phone numbers (incl. extra contacts) to the latest `psg_epc_totals` snapshot and returns
  total installs plus the previous snapshot (≥25 days older) for "last month". It needs a new
  totals snapshot each month to stay current. The portal scrape has no registration date.
- The Pipeline's **Lead** column is sorted busiest first by `lead_activity()`: the same matching
  for every lead in stage `lead` at once, returning installs added last month and total installs.
  Leads with no portal match go to the bottom. Each lead card shows the figure (☀ +N last month).
- PM Surya Ghar lookups are materialized views refreshed nightly by
  `refresh-psg-lookups-nightly` (21:00 UTC). After loading a new snapshot, run
  `select refresh_psg_lookups(); select compute_client_geo();`.

## Scheduled jobs (pg_cron, UTC)

| Job | Schedule | Calls |
|---|---|---|
| `daily-report-6am` | 00:30 daily (06:00 IST) | `daily_report` |
| `assign-daily-leads` | 00:30 Mon–Fri | `assign-daily-leads` |
| `evening-reminder-weekday` | every 15 min 11–16 Mon–Fri | `evening-reminder` |
| `evening-reminder-weekend` | every 15 min 02–16 Sat–Sun | `evening-reminder` |
| `daily-crm-backup` | 20:30 daily (02:00 IST) | `daily-backup` |
| `refresh-psg-lookups-nightly` | 21:00 daily | `refresh_psg_lookups()` + `compute_client_geo()` |
