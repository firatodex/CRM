# Database (Supabase project `sqmfeumltrtluchfzhku`)

## What's in the repo

| Path | What it is |
|---|---|
| `supabase/migrations/*.sql` | All 57 migrations recorded in the live database (`supabase_migrations.schema_migrations`), copied byte-for-byte on 2026-12-04 and checked against the database with an MD5 checksum. File names match the live version numbers, so `supabase db push` will not re-run them. |
| `supabase/schema/live_schema.sql` | Snapshot of everything in the `public` schema: tables, constraints, indexes, views, functions, triggers, RLS, policies and cron jobs. Generated from the live catalog and checksum-verified. **Reference only — do not run it.** |
| `docs/archive/old-repo-migrations/` | The 9 migration files the repo had before 2026-12-04. Their version numbers never matched the live database; superseded by `supabase/migrations/`. |
| `docs/archive/schema.sql`, `PHASE1_MIGRATIONS.sql`, `rls_policies.sql` | Older hand-written schema files. Out of date — history only. |

### Values blanked out in the repo

These secrets appear in the live database but are replaced with placeholders in git:

| Placeholder | Where | Real value lives in |
|---|---|---|
| `__BACKUP_SECRET_NOT_IN_REPO__` | migration `20260620190449`, `trigger_daily_backup()`, `daily-backup` function | the live function + live SQL function |
| `__INGEST_KEY_HASH_NOT_IN_REPO__` | migration `20261123125155` (`money_settings`) | `money_settings` row |
| `__ANON_KEY_NOT_IN_REPO__` | `trigger_daily_report()` (snapshot only) | live SQL function (public anon key) |
| `__INGEST_TOKEN_NOT_IN_REPO__` | `psg-ingest` function | live function |

Recommended follow-up: move the backup secret and the PSG ingest token into Vault
(like `telegram_token`) so the repo copy can be deployed as-is.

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
- **Payments are not delete-protected in the database.** The rule "never delete a payment"
  is a convention; `ClientTab.jsx` still has a one-click `×` that deletes adjustment rows.
- **Cascades:** deleting a client deletes its deals, payments, contact log, tasks, lead
  contacts, qual checks and geo row (`ON DELETE CASCADE`). The app's client delete button
  therefore removes a lot of history.
- **Legacy tables still in the database** (kept, not deleted). Nothing in the code reads:
  `all_leads_backup`, `backup_*_20261026`, `clients_parked`, `clients_without_website`,
  `pm_surya_ghar_all_vendors`, `pm_surya_ghar_scan_log`, `execution_tasks`, `audit_log`,
  `health_history`, `implementation_tasks/_milestones/_blockers`, `settings`.
- **Tables the app queries but cannot read:** `users` (Team screen, deal assignment,
  delivery tracker), `customer_health` (Health screen), `implementations` (Delivery screen)
  and `deal_ownership_history` have RLS on and **no policy**, so for the logged-in user
  those screens always come back empty. Either add policies or remove those screens.
- Legacy `discovery_*` / `pain_point` columns on `clients` must not be touched; PSDM checks
  live in `qual_checks` (append-only) + `qual_checks_latest`.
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
