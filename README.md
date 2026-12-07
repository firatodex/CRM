# Dyzen Solar Technologies CRM (OpsCraft CRM)

Sales CRM for selling apps to solar EPC companies in Gujarat: lead pipeline, call log,
deals and payments (with GST), Territory map from PM Surya Ghar data, and Telegram
reports/reminders.

- **Frontend:** React 18 + Vite, deployed by Vercel from `main` (`vite build` → `dist/`).
- **Backend:** Supabase project `sqmfeumltrtluchfzhku` (Postgres + Auth + Edge Functions + pg_cron).
- **AI endpoint:** `api/gemini.js` (Vercel serverless function, login required).

## Run locally

```bash
npm ci
cp .env.example .env.local   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run build` | Production build into `dist/` (not committed) |
| `npm run lint` | ESLint — any error or warning fails |
| `npm test` | Unit tests for the money logic (revenue, GST, billing) |
| `npm run check` | lint + test + build — run before pushing |

CI runs `npm run check` on every push and pull request (`.github/workflows/ci.yml`).

## Where things live

```
src/
  main.jsx, App.jsx        entry point; App holds navigation and most shared state
  components/              one file per screen / modal (DetailModal = lead screen)
  utils/                   pure logic: paymentMath, collectionQueue, revenue, ...
  components/agreement/    client agreement: builder tab, public signing page (/agree/<token>)
  components/settings/     Settings tab (company, email + API key, terms, scope templates)
  components/journal/      company journal tab + Lessons page
  components/lead/         lead screen parts: header, folding sections, phone numbers, installs, nearby
                           (tabs per stage and the header money line: utils/leadLayout.js)
  utils.js                 formatting helpers (dates, ₹, phone) — reuse these
  supabase.js              Supabase client
  qualChecks.js            PSDM Discovery checks (append-only table)
  territoryData.js         Gujarat map data
api/gemini.js              Vercel function (Gemini proxy)
supabase/
  functions/               Edge functions (Deno); shared helpers in functions/_shared/
  migrations/              every migration applied to the live DB, exactly as applied
  schema/live_schema.sql   full snapshot of the live schema (reference only)
  config.toml              keeps verify_jwt = false for all functions on deploy
tests/                     Vitest unit tests (run in IST; see vitest.config.mjs)
docs/
  DATABASE.md              how the database is managed — read before changing it
  EDGE_FUNCTIONS.md        what each function does and how to deploy safely
  BACKUPS.md               nightly JSON backups to Storage
  archive/                 old reports and superseded SQL, kept for history only
```

## Ground rules

- **Data is never deleted.** Payments are voided (amount 0, paid, label `Void — …`), not deleted;
  clients are marked dead. The database enforces this: deletes on `clients`, `deals` and `payments` are blocked.
- **Schema changes go through a migration file** in `supabase/migrations/` — see `docs/DATABASE.md`.
- **No secrets in git.** Tokens live in Supabase Vault / edge-function secrets / Vercel env vars.
- Phones are matched on the last 10 digits.
- Before removing code, check nothing imports it; before adding a helper, check `src/utils*`.
