-- Plafond quotidien d'appels IA (appelé par api/ai.ts). Déjà appliqué (migration « plafond_quotidien_ia »).
create table if not exists public.ai_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  calls   int  not null default 0 check (calls >= 0),
  primary key (user_id, day)
);
alter table public.ai_daily_usage enable row level security;
revoke all on public.ai_daily_usage from anon, authenticated;

create or replace function public.increment_ai_usage(p_user uuid, p_day date, p_limit int)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into ai_daily_usage (user_id, day) values (p_user, p_day) on conflict do nothing;
  update ai_daily_usage set calls = calls + 1 where user_id = p_user and day = p_day and calls < p_limit;
  return found;
end $$;
revoke all on function public.increment_ai_usage(uuid, date, int) from public, anon, authenticated;
grant execute on function public.increment_ai_usage(uuid, date, int) to service_role;
