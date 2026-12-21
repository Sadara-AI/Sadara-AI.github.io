-- 2026-12-21: edit a paid month's start and end, and mark a plan as not paid, from /admin#users. Run once in Supabase > SQL Editor, after
-- 2026-12-21-plan-since.sql. Safe to run again.
--
-- The owner corrects or extends a subscription by hand (a transfer that arrived late, a goodwill week). Credits do
-- not change. An end that is already past makes expire_plans() move the account to the free plan within the hour.

create or replace function public.admin_set_plan_dates(p_user uuid, p_since timestamptz, p_until timestamptz)
returns void
language plpgsql security definer set search_path to 'public' as $function$
declare v_plan text; v_since timestamptz; v_until timestamptz; v_email text; v_admin text;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if p_until is null then raise exception 'an end date is required'; end if;
  if p_since is not null and p_since >= p_until then raise exception 'the end must come after the start'; end if;
  select plan, plan_since, plan_until, email into v_plan, v_since, v_until, v_email
    from public.profiles where id = p_user for update;
  if not found then raise exception 'unknown account'; end if;
  if coalesce(v_plan, 'free') = 'free' then raise exception 'the free plan has no dates'; end if;
  update public.profiles set plan_since = p_since, plan_until = p_until where id = p_user;
  select email into v_admin from public.profiles where id = auth.uid();
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'plan_dates', jsonb_build_object(
    'plan', v_plan, 'since', p_since, 'until', p_until, 'was_since', v_since, 'was_until', v_until));
end $function$;
revoke all on function public.admin_set_plan_dates(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_set_plan_dates(uuid, timestamptz, timestamptz) to authenticated;

-- /admin «غير مدفوع» (owner, 2026-12-21): marks a plan as not paid. Only the payment status changes: the plan, its
-- dates and the credits stay, and the month still ends on its own date. شهر مدفوع (grant_plan_month) marks it paid again.
alter table public.profiles add column if not exists plan_unpaid boolean not null default false;

create or replace function public.guard_plan_until()
returns trigger language plpgsql as $function$
begin
  if (new.plan_until is distinct from old.plan_until or new.plan_since is distinct from old.plan_since
      or new.plan_unpaid is distinct from old.plan_unpaid)
     and current_user in ('authenticated', 'anon') then
    raise exception 'plan_until, plan_since and plan_unpaid are read-only';
  end if;
  return new;
end $function$;

create or replace function public.admin_set_unpaid(p_user uuid, p_unpaid boolean)
returns void
language plpgsql security definer set search_path to 'public' as $function$
declare v_plan text; v_was boolean; v_email text; v_admin text;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  select plan, plan_unpaid, email into v_plan, v_was, v_email from public.profiles where id = p_user for update;
  if not found then raise exception 'unknown account'; end if;
  if coalesce(v_plan, 'free') = 'free' and coalesce(p_unpaid, false) then raise exception 'the free plan has nothing to pay'; end if;
  update public.profiles set plan_unpaid = coalesce(p_unpaid, false) where id = p_user;
  select email into v_admin from public.profiles where id = auth.uid();
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'plan_unpaid', jsonb_build_object('plan', v_plan, 'unpaid', coalesce(p_unpaid, false)));
end $function$;
revoke all on function public.admin_set_unpaid(uuid, boolean) from public, anon;
grant execute on function public.admin_set_unpaid(uuid, boolean) to authenticated;

-- a paid month marks the plan paid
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
     set plan = p_plan, plan_until = v_new, credits = v_credits, plan_unpaid = false,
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

-- a month that ends clears the flag with the dates
create or replace function public.expire_plans()
returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n int;
begin
  update public.profiles set plan = 'free', plan_until = null, plan_since = null, plan_unpaid = false
  where plan_until is not null and plan_until <= now() and plan <> 'free';
  get diagnostics n = row_count;
  update public.profiles set plan_until = null, plan_since = null, plan_unpaid = false
  where (plan_until is not null or plan_since is not null or plan_unpaid) and plan = 'free';
  return n;
end $function$;
revoke all on function public.expire_plans() from public, anon, authenticated;

-- the users table reads the flag with the dates; the return type changes, so the old function is dropped first
drop function if exists public.admin_plan_periods();
create function public.admin_plan_periods()
returns table (id uuid, plan_since timestamptz, plan_until timestamptz, plan_unpaid boolean)
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return query select p.id, p.plan_since, p.plan_until, p.plan_unpaid from public.profiles p
    where p.plan_until is not null or p.plan_unpaid;
end $function$;
revoke all on function public.admin_plan_periods() from public, anon;
grant execute on function public.admin_plan_periods() to authenticated;
