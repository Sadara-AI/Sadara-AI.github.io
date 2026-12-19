-- 2026-12-19: what each image cost and which model made it, for the owner dashboard.
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- The cost lives in its own table, not on `jobs`: a customer can read their own jobs, and must never see what an
-- image cost us or which provider made it. RLS is on with no policies, so only the service role (the generate
-- function) writes it and only SECURITY DEFINER functions such as admin_stats() read it.

create table if not exists public.job_costs (
  job_id     uuid primary key references public.jobs(id) on delete cascade,
  session_id uuid,
  model      text,
  cost_usd   numeric(12, 6),
  created_at timestamptz not null default now()
);
create index if not exists job_costs_session_idx on public.job_costs (session_id);
alter table public.job_costs enable row level security;
revoke all on public.job_costs from anon, authenticated;

-- admin_stats(): the same as before, plus the generation cost (all time and this week) and, on each recent
-- session, its image count, total cost and model(s). Images made before this table existed have no cost row.
-- recent_sessions holds the latest 300 (was 25), so the sessions page can filter and sum them.
create or replace function public.admin_stats()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r jsonb;
begin
if not public.is_admin() then raise exception 'not authorized'; end if;
select jsonb_build_object(
'users', (select count(*) from public.profiles),
'users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
'sessions', (select count(*) from public.sessions),
'sessions_7d', (select count(*) from public.sessions where created_at > now() - interval '7 days'),
'images', (select count(*) from public.images),
'credits_spent', coalesce((select sum(credits_spent) from public.sessions), 0),
'credits_outstanding', coalesce((select sum(credits) from public.profiles), 0),
'orders', (select count(*) from public.orders),
'revenue_paid', coalesce((select sum(amount_usd) from public.orders where status = 'paid'), 0),
'products', (select count(*) from public.products),
'cost_usd', coalesce((select sum(cost_usd) from public.job_costs), 0),
'cost_usd_7d', coalesce((select sum(cost_usd) from public.job_costs where created_at > now() - interval '7 days'), 0),
'cost_images', (select count(cost_usd) from public.job_costs),
'recent_sessions', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
select s.id, s.status, s.source, s.gender, s.model_key, s.credits_spent, s.created_at, p.email,
       (select count(*) from public.images i where i.session_id = s.id) as images,
       c.cost_usd, c.priced, c.models
from public.sessions s left join public.profiles p on p.id = s.user_id
left join lateral (
  select sum(jc.cost_usd) as cost_usd, count(jc.cost_usd) as priced,
         string_agg(distinct jc.model, ', ') as models
  from public.job_costs jc where jc.session_id = s.id
) c on true
order by s.created_at desc limit 300) t),
'recent_users', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
select id, email, plan, credits, role, created_at from public.profiles order by created_at desc limit 25) t),
'recent_orders', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
select id, plan, amount_usd, status, created_at from public.orders order by created_at desc limit 25) t),
'trial_used_today', (select count(*) from public.trial_usage where used_at >= (date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo')),
'settings', (select coalesce(jsonb_object_agg(key, case when is_secret then (case when coalesce(value,'') = '' then 'empty' else 'set' end) else value end), '{}'::jsonb) from public.app_settings)
) into r;
return r;
end $function$;
