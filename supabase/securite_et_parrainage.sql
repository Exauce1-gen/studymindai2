-- ════════════════════════════════════════════════════════════════
--  SÉCURITÉ DE LA BASE + PARRAINAGE CÔTÉ SERVEUR
--  Déjà appliqué sur le projet Supabase (migrations : durcissement_fonctions_politiques_index,
--  parrainage_securise, protection_colonnes_premium). Gardé ici pour pouvoir reconstruire la base.
-- ════════════════════════════════════════════════════════════════

-- 1) Fonctions : chemin de recherche fixe + déclencheur non appelable par l'API
alter function public.update_user_stats_updated_at() set search_path = public;
alter function public.get_average_score(uuid)       set search_path = public;
alter function public.update_updated_at_column()    set search_path = public;
alter function public.check_expired_premium()       set search_path = public;
alter function public.handle_new_user()             set search_path = public;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2) Règles d'accès : auth.uid() évalué une fois par requête, règles inutiles supprimées
--    (voir la migration pour la liste complète des ALTER POLICY)
drop policy if exists "Users can update own profile" on public.user_stats;       -- ne correspondait jamais
drop policy if exists "Users can insert own transactions" on public.transactions; -- seul le webhook écrit ici

-- 3) Index sur les clés étrangères
create index if not exists idx_notifications_user_id       on public.notifications (user_id);
create index if not exists idx_notification_reads_user_id  on public.notification_reads (user_id);
create index if not exists idx_users_referred_by           on public.users (referred_by);

-- 4) Le Premium ne s'écrit que côté serveur
create or replace function public.protect_premium_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.is_premium := false; new.premium_until := null; new.referred_by := null;
    else
      new.is_premium := old.is_premium; new.premium_until := old.premium_until; new.referred_by := old.referred_by;
    end if;
  end if;
  return new;
end $$;
revoke all on function public.protect_premium_columns() from public, anon, authenticated;
drop trigger if exists protect_premium_columns on public.users;
create trigger protect_premium_columns before insert or update on public.users
  for each row execute function public.protect_premium_columns();

-- 5) Parrainage : fonction sécurisée appelée à la fin de l'inscription (rpc 'claim_referral')
--    Le filleul et le parrain reçoivent chacun 7 jours de Premium ; le parrain est notifié.
--    Refus : pas connecté, déjà parrainé, compte de plus de 3 jours, code invalide ou son propre code.
--    (Définition complète : voir la migration « parrainage_securise ».)
