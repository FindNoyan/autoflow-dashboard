# AutoFlow — Automation Dashboard

A dashboard UI for monitoring automated workflows — active/paused/failed
status, success rates, and a recent-runs activity feed. Built with
Next.js (App Router) and Tailwind CSS v4.

Live demo: https://autoflow.findnoyan.me

## Tech stack

- Next.js 16 (App Router)
- Tailwind CSS v4
- Supabase (Postgres + Auth, Step 1: schema + auth pages, Step 2: dashboard reads real user data)
- Space Grotesk, Inter, JetBrains Mono (Google Fonts)

## Features

- **Workflows table** — every workflow with its status (active, paused,
  failed), last run, and success rate.
- **Filter + search** — filter by status (with per-status counts) or search
  by workflow name.
- **Sortable columns** — click Name, Last run, or Success rate to sort;
  headers use `aria-sort`.
- **Workflow detail** — click a workflow name to see its summary and its
  recent runs.
- **Run detail in the feed** — click a run in the Recent runs feed to see
  its status as text; a failed run gets a Retry button there.
- **Pause / resume + retry** — pause a workflow or retry a failed run from
  the dashboard. These actions are local to the browser: they do not
  re-run anything or write to the database.
- **Refresh control** — re-fetch workflows + runs without a full-page
  reload, with a "Last synced" time that updates only after a successful
  fetch.
- **Real data with Supabase** — logged in, the dashboard shows your own
  workflows, runs, and stats (Row Level Security enforced); logged out,
  it shows labelled demo data (5 workflows, 4 runs). Stats are computed
  from real data and are 0 with no runs, never faked.
- **AI chatbot** — a floating chat button answers from your own workflows
  and runs (server-only route, Gemini key optional); logged out it answers
  from labelled demo data only.
- **Workflow runner core** (`lib/workflows/runner.js`) — the pure engine
  behind the flagship direction (webhook trigger -> steps -> run log ->
  retry -> alert): ordered steps with injected handlers, condition steps
  that skip the rest honestly, bounded retries (max 3 attempts),
  idempotency planning so a retried webhook delivery does not run twice,
  and a pure usage-gate decision for plan limits.
- **Run ledger + API keys** (`lib/workflows/runLedger.js`,
  `supabase/migrations/2027-01-02-run-ledger-api-keys.sql`) — runs gain
  an idempotency key with a unique index (a retried delivery cannot be
  recorded twice), trigger, per-step log, and start/finish times;
  `api_keys` stores only SHA-256 key hashes for the coming webhook
  route. The webhook route itself is the next slice; nothing runs from
  the dashboard yet, and existing databases need the migration run once
  in the Supabase SQL Editor.
- **Accessible controls** — labelled buttons and inputs, `aria-sort` on
  sortable headers, `aria-pressed` on filter buttons, `aria-expanded` on
  run rows, `aria-current` on the active sidebar link.

## Project structure

```
.
├── app/
│   ├── api/chat/route.js
│   ├── components/
│   │   ├── AuthForm.jsx
│   │   ├── DashboardBody.jsx
│   │   ├── LogoutButton.jsx
│   │   ├── RefreshControl.jsx
│   │   ├── RefreshControl.test.jsx
│   │   ├── RunsFeed.jsx
│   │   ├── Sidebar.jsx
│   │   ├── StatsRow.jsx
│   │   ├── StatusDot.jsx
│   │   ├── StatusDot.test.jsx
│   │   ├── Topbar.jsx
│   │   ├── WorkflowDetail.jsx
│   │   ├── WorkflowsFilter.jsx
│   │   ├── WorkflowsSection.jsx
│   │   └── WorkflowsTable.jsx
│   ├── data/dashboard.js
│   ├── data/dashboard.test.js
│   ├── favicon.ico
│   ├── globals.css
│   ├── layout.js
│   ├── login/page.js
│   ├── page.js
│   └── signup/page.js
├── lib/
│   ├── supabase/
│   │   ├── client.js
│   │   ├── queries.js
│   │   └── server.js
│   └── workflows/
│       ├── actions.js
│       ├── aiStep.js
│       ├── aiStep.test.js
│       ├── actions.test.js
│       ├── detail.js
│       ├── detail.test.js
│       ├── filter.js
│       ├── filter.test.js
│       ├── formatSyncTime.js
│       ├── formatSyncTime.test.js
│       ├── runLedger.js
│       ├── runLedger.test.js
│       ├── runner.js
│       ├── runner.test.js
│       ├── sort.js
│       └── sort.test.js
├── supabase/
│   ├── schema.sql
│   └── migrations/2027-01-02-run-ledger-api-keys.sql
├── .env.example
├── .gitignore
├── jsconfig.json
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── README.md
└── vitest.config.js
```

`app/data/dashboard.js` holds the demo data (5 workflows, 4 runs, stats,
sidebar links). `lib/workflows/` holds the pure helpers (filter, sort,
pause/resume + retry, run lookup, sync-time formatting) — no React or DOM
in them. `lib/supabase/` holds the browser + server clients and the data
queries.

## Screenshots

No screenshots yet — this section will hold dashboard captures once they
are taken. Nothing is faked here.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000 to view it locally.

The dashboard demo works with no env vars set. Login / signup need
Supabase configured (see Step 1 below).

## Step 1 — Supabase setup (Noyan)

Do this once. Never share keys in chat. Never commit `.env`.

1. **Create the project:** In Supabase, create a free project named `autoflow`.
2. **Run the schema:** Open Supabase Dashboard → SQL Editor → New query,
   paste the entire `supabase/schema.sql` file, and press Run. This creates
   `workflows`, `runs`, and `chat_messages` with Row Level Security so each
   user only sees their own rows. No demo seed data is inserted.
3. **Copy the keys:** In Supabase Dashboard → Settings → API, copy the
   Project URL and the `anon` public key.
4. **Paste into Vercel:** Vercel → Project → Settings → Environment
   Variables, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public key

   For local dev, copy `.env.example` to `.env.local` and fill in the same
   two values. `.env.local` is git-ignored.

Then open `/signup` to create an account, `/login` to sign in.

## Step 2 — Real data

The dashboard reads from Supabase when a user is logged in, and shows
demo data otherwise:

- **Logged out (or Supabase not configured):** the public demo page is
  shown unchanged, with a "Demo data — log in to see your workflows"
  label. The page is NOT locked.
- **Logged in:** the dashboard shows THAT user's own workflows, runs,
  and stats from Supabase (RLS enforced — users never see each other's
  rows). Stats are computed from real data: total runs, success rate,
  time saved as an honest estimate (15 min per successful run), active
  workflows. With no runs, values are 0 — never faked.
- **Refresh:** a Refresh button above the Recent runs feed re-fetches
  the workflows + runs from Supabase without a full-page reload, and
  shows a "Last synced" time that updates only after a successful
  fetch. While it runs, the old data stays visible; a failed refresh
  shows an inline error instead of wiping the dashboard. Logged out,
  the demo data is static, so Refresh only updates the sync time.
- **Run details:** clicking a run in the Recent runs feed expands it
  to show its status as text, and a failed run gets a Retry button
  there — the same retry the workflow detail panel already had. A
  retried run is marked "retried" in both places. Like pausing,
  retrying is local to the browser: it does not re-run anything or
  write to the database.
- **Logged in, no data yet:** a friendly empty state with a
  "Load demo workflows" button. Clicking it inserts the 5 demo workflows
  + 4 runs into THAT user's account only. Nothing is auto-seeded.

How to test (live): log in → empty state → click "Load demo workflows"
→ real rows appear → browser refresh (rows persist) → click Refresh
(Last synced updates) → expand a failed run in the feed and retry it
(marked retried in the feed and in its workflow panel) → log out (demo
data + label return).

## Step 3 — AI chatbot

A floating chat button at the bottom-right of the dashboard opens a
360px panel with three suggested questions ("Which workflow failed
most recently?", "What is my success rate?", "Which workflows are
paused?"), a typing state, and an error + retry state.

- **Logged in:** questions go to the server-only `/api/chat` route.
  The browser sends its Supabase access token, the route validates it,
  then loads only that user's workflows and runs through RLS and
  answers from those rows. The Gemini key (server env var
  `GEMINI_API_KEY`, never `NEXT_PUBLIC_`, never committed) is used
  when configured; without it, the three suggested questions are still
  answered deterministically from the user's real data, and other
  questions return a plain "AI unavailable" error instead of an
  invented answer. User + assistant messages are saved to
  `chat_messages` and reloaded when the panel opens.
- **Logged out:** answers are computed locally from the public demo
  data only, labelled "Demo data", and no request is sent anywhere.
  Visitors can never reach the AI route or see another user's data.

How to test (live): log in → click the chat button → ask a suggested
question → the answer must match your real rows → refresh (chat
history persists) → log out → the same question gives the labelled
demo answer. Add `GEMINI_API_KEY` in Vercel → Project → Settings →
Environment Variables for full AI answers to any question.

## Build

```bash
npm run build
```

## Running the tests

```bash
npm test
```

Vitest covers the pure workflow helpers (`lib/workflows/` — filter, sort,
pause/retry actions, sync-time formatting, run lookup), the shape of the
demo data module (`app/data/dashboard.js`), and two presentational
components (`StatusDot`, `RefreshControl`) with React Testing Library.
The helpers are pure functions, so their tests need no DOM; the
component tests opt into jsdom.

## Deploy

Deploys directly to Vercel — connect the repo and it just works, no
extra config needed. Add the two Supabase env vars in Vercel before
testing login on the live site.
