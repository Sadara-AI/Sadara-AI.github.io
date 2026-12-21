-- 2026-12-21: the start of a subscription, for the start and end columns on /admin#users.
-- Run once in Supabase > SQL Editor, after 2026-12-21-plan-periods.sql. Safe to run again.
--
-- profiles.plan_since: the day the current run of paid months began. Renewing the same plan before it ends keeps it;
-- a new plan, or one that had already ended, starts it again now. Cleared with plan_until when the plan ends.

alter table public.profiles add column if not exists plan_since timestamptz;

create or replace function public.guard_plan_until()
returns trigger language plpgsql as $function$
begin
  if (new.plan_until is distinct from old.plan_until or new.plan_since is distinct from old.plan_since)
     and current_user in ('authenticated', 'anon') then
    raise exception 'plan_until and plan_since are read-only';
  end if;
  return new;
end $function$;

create or replace function public.grant_plan_month(p_user uuid, p_plan text)
returns timestamptz
language plpgsql security definer set search_path to 'public' as $function$
declare v_credits int; v_before int; v_plan text; v_until timestamptz; v_since timestamptz; v_new timestamptz; v_keep boolean;
begin
  if p_plan is null or p_plan in ('free', 'starter') then raise exception 'a paid plan is required'; end if;
  select credits into v_credits from public.plans where id = p_plan;
  if v_credits is null then raise exception 'unknown plan %', p_plan; end if;
  select coalesce(credits, 0), plan, plan_until, plan_since into v_before, v_plan, v_until, v_since
    from public.profiles where id = p_user for update;
  if not found then raise exception 'unknown account'; end if;
  v_keep := v_plan = p_plan and v_until > now();
  v_new := case when v_keep then v_until else now() end + interval '1 month';
  update public.profiles
     set plan = p_plan, plan_until = v_new, credits = v_credits,
         plan_since = case when v_keep then coalesce(v_since, now()) else now() end
   where id = p_user;
  if v_credits <> v_before then
    begin
      insert into public.credit_ledger (user_id, delta, reason) values (p_user, v_credits - v_before, 'plan');
    exception when check_violation then
      insert into public.credit_ledger (user_id, delta, reason) values (p_user, v_credits - v_before, 'admin');
    end;
  end if;
  return v_new;
end $function$;
revoke all on function public.grant_plan_month(uuid, text) from public, anon, authenticated;

-- now with the start; the return type changes, so the old function is dropped first
drop function if exists public.admin_plan_periods();
create function public.admin_plan_periods()
returns table (id uuid, plan_since timestamptz, plan_until timestamptz)
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return query select p.id, p.plan_since, p.plan_until from public.profiles p where p.plan_until is not null;
end $function$;
revoke all on function public.admin_plan_periods() from public, anon;
grant execute on function public.admin_plan_periods() to authenticated;

create or replace function public.expire_plans()
returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n int;
begin
  update public.profiles set plan = 'free', plan_until = null, plan_since = null
  where plan_until is not null and plan_until <= now() and plan <> 'free';
  get diagnostics n = row_count;
  update public.profiles set plan_until = null, plan_since = null where (plan_until is not null or plan_since is not null) and plan = 'free';
  return n;
end $function$;
revoke all on function public.expire_plans() from public, anon, authenticated;
