# Edge functions (`supabase/functions/`)

All functions run with **`verify_jwt = false`** (they authenticate themselves) — this is
pinned in `supabase/config.toml` so a CLI deploy keeps it.

| Function | Triggered by | Auth | Purpose |
|---|---|---|---|
| `daily_report` | cron 06:00 IST | — | Telegram morning report (revenue vs ₹2L target, pipeline, today's calls) |
| `evening-reminder` | cron every 15 min | — | Telegram "call in 15 min" reminders |
| `telegram-bot` | Telegram webhook | only answers chat id 933636460 | `/status`, `/lead`, `/log` |
| `assign-daily-leads` | cron 06:00 IST Mon–Fri | — | Puts 15 uncontacted leads in Today |
| `setup-webhook` | manual | — | Points the bot webhook at `telegram-bot` (run after rotating the token) |
| `daily-backup` | cron 02:00 IST | `x-backup-secret` header (Vault `backup_secret`) | JSON backup of every public table to Storage `crm-backups` (keeps 90 days) |
| `psg-ingest` | manual (portal scrape) | `x-ingest-token` header (Vault `psg_ingest_token`) | Upserts PM Surya Ghar vendor snapshots / totals |
| `agreements` | CRM (Agreement tab, Settings) + client's signing page `/agree/<token>` | `send`/`test_email`: CRM login (user JWT checked in code); `view`/`sign`: the agreement's random token | Sends the signing link by email, serves the agreement, records the finger signature (name, time, IP, device, SHA-256 of the content), makes the signed PDF (Storage `agreements`), emails it, Telegram alert |
| `money-ingest` | phone shortcut / SMS forwarder | `x-key` (SHA-256 in `money_settings`) | Personal/business money tracker entries |

## Shared code (`_shared/`)

| File | Used by | What |
|---|---|---|
| `tg.ts` | all Telegram functions | Reads the bot token from Vault (`get_telegram_token()`) |
| `phonebook.ts` | `daily_report`, `evening-reminder`, `telegram-bot` | Alternate numbers + last dialed number |
| `revenue.ts` | `daily_report`, `telegram-bot` | Monthly revenue rule and `MONTHLY_TARGET` |

Before 2026-12-04 each function had its own copy of these files. The deployed functions
still contain those (identical) copies; the next deploy from the repo will use `_shared/`.

## Deploying

```bash
supabase functions deploy <name> --project-ref sqmfeumltrtluchfzhku
```

The CLI bundles `_shared/` automatically. When deploying through the Supabase MCP tool
instead, include the shared files in the upload with their relative paths
(e.g. `../_shared/tg.ts`) and pass `verify_jwt: false`.

No secrets are hardcoded in the repo copies: the Telegram token, backup secret and PSG ingest
token are read from Vault at run time, so any function can be deployed from the repo as-is.
