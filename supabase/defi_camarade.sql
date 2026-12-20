-- ════════════════════════════════════════════════════════════════
--  MODE « DÉFI UN CAMARADE »
--  À exécuter UNE SEULE FOIS dans Supabase : SQL Editor > New query > Run
--  (sans danger si on l'exécute deux fois)
-- ════════════════════════════════════════════════════════════════

-- 1) Les quiz partagés (un code court = un quiz)
create table if not exists public.shared_quizzes (
  code          text primary key,
  creator_id    uuid references auth.users(id) on delete set null,
  creator_name  text not null default 'Un camarade',
  subject       text,
  title         text,
  questions     jsonb not null,
  creator_score numeric check (creator_score >= 0 and creator_score <= 20),
  created_at    timestamptz not null default now()
);

-- 2) Les scores obtenus sur chaque défi (pour le classement)
create table if not exists public.challenge_attempts (
  id          bigint generated always as identity primary key,
  code        text not null references public.shared_quizzes(code) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  player_name text not null default 'Un camarade',
  score       numeric not null check (score >= 0 and score <= 20),
  created_at  timestamptz not null default now()
);

create index if not exists challenge_attempts_code_idx
  on public.challenge_attempts (code, score desc);

-- 3) Sécurité (Row Level Security)
alter table public.shared_quizzes     enable row level security;
alter table public.challenge_attempts enable row level security;

-- Tout le monde peut LIRE un défi (il faut connaître le code, qui est aléatoire)
drop policy if exists defi_lecture_publique on public.shared_quizzes;
create policy defi_lecture_publique on public.shared_quizzes
  for select using (true);

-- Seul un utilisateur connecté peut CRÉER un défi, à son propre nom
drop policy if exists defi_creation_connecte on public.shared_quizzes;
create policy defi_creation_connecte on public.shared_quizzes
  for insert to authenticated with check (creator_id = auth.uid());

-- Le classement est lisible par tous (prénom + score seulement)
drop policy if exists tentatives_lecture_publique on public.challenge_attempts;
create policy tentatives_lecture_publique on public.challenge_attempts
  for select using (true);

-- Un utilisateur connecté n'ajoute que ses propres scores
drop policy if exists tentatives_ajout_connecte on public.challenge_attempts;
create policy tentatives_ajout_connecte on public.challenge_attempts
  for insert to authenticated with check (user_id = auth.uid());

grant select on public.shared_quizzes, public.challenge_attempts to anon, authenticated;
grant insert on public.shared_quizzes, public.challenge_attempts to authenticated;
