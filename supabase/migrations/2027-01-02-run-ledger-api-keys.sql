-- AutoFlow run ledger + API keys (existing databases).
-- Run once in Supabase SQL Editor. Idempotent: safe to re-run.
--
-- What this adds:
-- 1. Ledger columns on public.runs (idempotency_key, trigger, step_log,
--    started_at, finished_at) and 'skipped' as a run status, matching
--    the runner core. A unique index makes the same idempotency key
--    impossible to record twice for one user, even concurrently.
-- 2. public.api_keys for the coming webhook route: only the SHA-256
--    hash of a key is stored, plus a short display prefix. The plain
--    key is shown once at creation (UI slice later) and never stored.

alter table public.runs add column if not exists idempotency_key text;
alter table public.runs add column if not exists trigger text not null default 'manual';
alter table public.runs add column if not exists step_log jsonb not null default '[]'::jsonb;
alter table public.runs add column if not exists started_at timestamptz;
alter table public.runs add column if not exists finished_at timestamptz;

alter table public.runs drop constraint if exists runs_status_check;
alter table public.runs add constraint runs_status_check
  check (status in ('success', 'failed', 'running', 'skipped'));
alter table public.runs drop constraint if exists runs_trigger_check;
alter table public.runs add constraint runs_trigger_check
  check (trigger in ('manual', 'webhook', 'schedule'));

create unique index if not exists runs_user_idempotency_unique_idx
  on public.runs (user_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null default 'API key',
  key_prefix text not null check (char_length(key_prefix) between 4 and 16),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  enabled boolean not null default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.api_keys enable row level security;
drop policy if exists "Users can view own api keys" on public.api_keys;
create policy "Users can view own api keys"
  on public.api_keys for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own api keys" on public.api_keys;
create policy "Users can insert own api keys"
  on public.api_keys for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own api keys" on public.api_keys;
create policy "Users can update own api keys"
  on public.api_keys for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own api keys" on public.api_keys;
create policy "Users can delete own api keys"
  on public.api_keys for delete using (auth.uid() = user_id);
