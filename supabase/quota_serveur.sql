-- ════════════════════════════════════════════════════════════════
--  COMPTEUR GRATUIT + BONUS PUB, VÉRIFIÉS PAR LE SERVEUR
--  À exécuter UNE SEULE FOIS dans Supabase : SQL Editor > New query > Run
--  (sans danger si on l'exécute deux fois)
--
--  Avant : les 3 utilisations gratuites et les bonus étaient comptés dans
--  le navigateur, donc modifiables par un utilisateur averti.
--  Après : tout est compté ici, par le serveur. Le navigateur ne fait que lire.
-- ════════════════════════════════════════════════════════════════

-- 1) Utilisations du jour, par personne et par fonction
create table if not exists public.ai_quota (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  feature text not null check (feature in ('summary', 'quiz', 'chat', 'exam')),
  used    int  not null default 0 check (used >= 0),
  bonus   int  not null default 0 check (bonus >= 0),
  primary key (user_id, day, feature)
);

-- 2) Demandes de bonus pub (l'heure de départ est celle du SERVEUR)
create table if not exists public.ad_bonus_requests (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  feature    text not null check (feature in ('summary', 'quiz', 'chat')),
  day        date not null,
  started_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index if not exists ad_bonus_requests_user_idx
  on public.ad_bonus_requests (user_id, started_at desc);

-- Aucune règle d'accès (policy) : le navigateur ne peut ni lire ni écrire ces tables.
-- Seul le serveur (clé service_role) y accède.
alter table public.ai_quota          enable row level security;
alter table public.ad_bonus_requests enable row level security;

-- 3) Consommer 1 utilisation gratuite. Atomique : impossible de dépasser la limite,
--    même avec plusieurs requêtes simultanées.
create or replace function public.consume_quota(p_user uuid, p_day date, p_feature text, p_free_limit int)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into ai_quota (user_id, day, feature) values (p_user, p_day, p_feature)
  on conflict do nothing;

  update ai_quota
     set used = used + 1
   where user_id = p_user and day = p_day and feature = p_feature
     and used < p_free_limit + bonus;

  return found;
end $$;

-- Rend l'utilisation si l'IA a échoué (la personne ne perd rien)
create or replace function public.refund_quota(p_user uuid, p_day date, p_feature text)
returns void
language sql security definer set search_path = public as $$
  update ai_quota set used = greatest(used - 1, 0)
   where user_id = p_user and day = p_day and feature = p_feature;
$$;

-- Où en est la personne aujourd'hui ?
create or replace function public.quota_status(p_user uuid, p_day date)
returns table (feature text, used int, bonus int)
language sql security definer set search_path = public as $$
  select q.feature, q.used, q.bonus from ai_quota q
   where q.user_id = p_user and q.day = p_day;
$$;

-- 4) Début d'un bonus pub : renvoie l'identifiant de la demande,
--    ou NULL si les bonus du jour sont déjà tous obtenus (ou trop de demandes en attente).
create or replace function public.start_ad_bonus(p_user uuid, p_day date, p_feature text, p_max int)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  b int;
  pending int;
  new_id uuid;
begin
  select coalesce(max(bonus), 0) into b
    from ai_quota where user_id = p_user and day = p_day and feature = p_feature;
  if b >= p_max then return null; end if;

  select count(*) into pending from ad_bonus_requests
   where user_id = p_user and claimed_at is null and started_at > now() - interval '1 hour';
  if pending >= 6 then return null; end if;

  insert into ad_bonus_requests (user_id, feature, day)
  values (p_user, p_feature, p_day)
  returning id into new_id;
  return new_id;
end $$;

-- 5) Récupérer le bonus : accordé seulement si le délai (mesuré par le serveur) est écoulé,
--    si la demande est récente, jamais utilisée, et si le maximum du jour n'est pas atteint.
--    Réponses : ok | too_early:<secondes> | expired | used | limit | unknown
create or replace function public.claim_ad_bonus(p_user uuid, p_request uuid, p_wait int, p_max int, p_max_age int)
returns text
language plpgsql security definer set search_path = public as $$
declare
  r ad_bonus_requests%rowtype;
  left_s int;
begin
  select * into r from ad_bonus_requests
   where id = p_request and user_id = p_user for update;
  if not found then return 'unknown'; end if;
  if r.claimed_at is not null then return 'used'; end if;
  if now() - r.started_at > make_interval(secs => p_max_age) then return 'expired'; end if;

  if now() - r.started_at < make_interval(secs => p_wait) then
    left_s := ceil(extract(epoch from (r.started_at + make_interval(secs => p_wait) - now())))::int;
    return 'too_early:' || left_s;
  end if;

  insert into ai_quota (user_id, day, feature) values (p_user, r.day, r.feature)
  on conflict do nothing;

  update ai_quota set bonus = bonus + 1
   where user_id = p_user and day = r.day and feature = r.feature and bonus < p_max;
  if not found then return 'limit'; end if;

  update ad_bonus_requests set claimed_at = now() where id = p_request;
  return 'ok';
end $$;

-- Seul le serveur (service_role) peut appeler ces fonctions
revoke all on function public.consume_quota(uuid, date, text, int)           from public, anon, authenticated;
revoke all on function public.refund_quota(uuid, date, text)                 from public, anon, authenticated;
revoke all on function public.quota_status(uuid, date)                       from public, anon, authenticated;
revoke all on function public.start_ad_bonus(uuid, date, text, int)          from public, anon, authenticated;
revoke all on function public.claim_ad_bonus(uuid, uuid, int, int, int)      from public, anon, authenticated;
grant execute on function public.consume_quota(uuid, date, text, int)        to service_role;
grant execute on function public.refund_quota(uuid, date, text)              to service_role;
grant execute on function public.quota_status(uuid, date)                    to service_role;
grant execute on function public.start_ad_bonus(uuid, date, text, int)       to service_role;
grant execute on function public.claim_ad_bonus(uuid, uuid, int, int, int)   to service_role;
