-- Run this once in your free Supabase project's SQL Editor
-- to enable live shared admin updates and a cross-device family leaderboard.

create table if not exists public.quiz_config (
  id text primary key,
  config jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_scores (
  id text primary key,
  player_name text not null,
  score integer not null,
  total_questions integer not null,
  name_guessed_first_try boolean not null default false,
  name_attempts integer not null default 1,
  answers jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.quiz_config enable row level security;
alter table public.quiz_scores enable row level security;

-- NOTE: This lightweight setup is designed for a casual private family game
-- shared via link. Anyone with the link can read the quiz and post a score.
-- For stricter admin write protection, consider restricting quiz_config writes
-- to authenticated Supabase users and signing in via the Admin tab.

drop policy if exists "Public read quiz_config" on public.quiz_config;
create policy "Public read quiz_config"
  on public.quiz_config for select
  using (true);

drop policy if exists "Public upsert quiz_config" on public.quiz_config;
create policy "Public upsert quiz_config"
  on public.quiz_config for insert
  with check (true);

drop policy if exists "Public update quiz_config" on public.quiz_config;
create policy "Public update quiz_config"
  on public.quiz_config for update
  using (true);

drop policy if exists "Public read quiz_scores" on public.quiz_scores;
create policy "Public read quiz_scores"
  on public.quiz_scores for select
  using (true);

drop policy if exists "Public insert quiz_scores" on public.quiz_scores;
create policy "Public insert quiz_scores"
  on public.quiz_scores for insert
  with check (true);

drop policy if exists "Public delete quiz_scores" on public.quiz_scores;
create policy "Public delete quiz_scores"
  on public.quiz_scores for delete
  using (true);

drop policy if exists "Public update quiz_scores" on public.quiz_scores;
create policy "Public update quiz_scores"
  on public.quiz_scores for update
  using (true);
