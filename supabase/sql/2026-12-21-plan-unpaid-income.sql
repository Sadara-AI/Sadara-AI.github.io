-- 2026-12-21: «غير مدفوع» removes the current paid month's income, «تعليم كمدفوع» records it again.
-- Run once in Supabase > SQL Editor, after 2026-12-21-plan-month-income.sql. Safe to run again.
--
-- Owner decision (2026-12-21): marking a plan not paid deletes the income row recorded with its current paid month;
-- marking it paid again asks for the amount and adds a new row. Older months' income is never touched. The plan, its
-- dates and the credits do not change either way.
--
-- profiles.plan_income_id: the income row of the current paid month (null for a gift month, a month with no amount,
-- or once the month ends). Set by admin_plan_month and admin_set_unpaid; read-only for customers.

alter table public.profiles add column if not exists plan_income_id uuid;

create or replace function public.guard_plan_until()
returns trigger language plpgsql as $function$
begin
  if (new.plan_until is distinct from old.plan_until or new.plan_since is distinct from old.plan_since
      or new.plan_unpaid is distinct from old.plan_unpaid or new.plan_income_id is distinct from old.plan_income_id)
     and current_user in ('authenticated', 'anon') then
    raise exception 'plan_until, plan_since, plan_unpaid and plan_income_id are read-only';
  end if;
  return new;
end $function$;

-- the income row of a paid month: one label and note for every place that writes it
create or replace function public.plan_income_insert(
  p_user uuid, p_plan text, p_amount numeric, p_currency text, p_method text, p_received_on date, p_until timestamptz
) returns uuid
language plpgsql security definer set search_path to 'public' as $function$
declare v_email text; v_name text; v_id uuid; cur text := upper(coalesce(nullif(trim(p_currency), ''), 'USD'));
begin
  if p_amount is null or p_amount <= 0 then return null; end if;
  if cur !~ '^[A-Z]{3}$' then raise exception 'currency must be three letters'; end if;
  if coalesce(p_method, 'bank') not in ('bank', 'card', 'wallet', 'cash', 'other') then raise exception 'unknown method'; end if;
  select email into v_email from public.profiles where id = p_user;
  select name into v_name from public.plans where id = p_plan;
  insert into public.income (received_on, label, plan, amount, currency, method, note, created_by)
  values (coalesce(p_received_on, current_date), 'اشتراك ' || coalesce(v_name, p_plan) || ' — ' || coalesce(v_email, ''),
          p_plan, p_amount, cur, coalesce(p_method, 'bank'),
          'شهر مدفوع' || case when p_until is null then '' else ' حتى ' || to_char(p_until, 'YYYY-MM-DD') end, auth.uid())
  returning id into v_id;
  return v_id;
end $function$;
revoke all on function public.plan_income_insert(uuid, text, numeric, text, text, date, timestamptz) from public, anon, authenticated;

-- a paid month (now remembering its income row)
create or replace function public.admin_plan_month(
  p_user uuid, p_plan text,
  p_amount numeric default null, p_currency text default null, p_method text default null, p_received_on date default null
) returns timestamptz
language plpgsql security definer set search_path to 'public' as $function$
declare v_until timestamptz; v_email text; v_admin text; v_income uuid;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'amount must be 0 or more'; end if;
  v_until := public.grant_plan_month(p_user, p_plan);
  v_income := public.plan_income_insert(p_user, p_plan, p_amount, p_currency, p_method, p_received_on, v_until);
  update public.profiles set plan_income_id = v_income where id = p_user;
  select email into v_email from public.profiles where id = p_user;
  select email into v_admin from public.profiles where id = auth.uid();
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'plan_month', jsonb_build_object(
    'plan', p_plan, 'until', v_until, 'amount', p_amount,
    'currency', case when p_amount is null then null else upper(coalesce(nullif(trim(p_currency), ''), 'USD')) end,
    'income_id', v_income));
  return v_until;
end $function$;
revoke all on function public.admin_plan_month(uuid, text, numeric, text, text, date) from public, anon;
grant execute on function public.admin_plan_month(uuid, text, numeric, text, text, date) to authenticated;

-- «غير مدفوع» deletes the current month's income; «تعليم كمدفوع» adds what was paid. The old two-argument version goes.
drop function if exists public.admin_set_unpaid(uuid, boolean);
create or replace function public.admin_set_unpaid(
  p_user uuid, p_unpaid boolean,
  p_amount numeric default null, p_currency text default null, p_method text default null, p_received_on date default null
) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare v_plan text; v_until timestamptz; v_inc uuid; v_email text; v_admin text;
        v_removed jsonb; v_new uuid; v_unpaid boolean := coalesce(p_unpaid, false);
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'amount must be 0 or more'; end if;
  select plan, plan_until, plan_income_id, email into v_plan, v_until, v_inc, v_email
    from public.profiles where id = p_user for update;
  if not found then raise exception 'unknown account'; end if;
  if coalesce(v_plan, 'free') = 'free' and v_unpaid then raise exception 'the free plan has nothing to pay'; end if;
  if v_unpaid then
    if v_inc is not null then
      delete from public.income where id = v_inc returning jsonb_build_object('amount', amount, 'currency', currency) into v_removed;
    end if;
    update public.profiles set plan_unpaid = true, plan_income_id = null where id = p_user;
  else
    -- paid again: a new income row, unless the month still has one
    if v_inc is null then
      v_new := public.plan_income_insert(p_user, v_plan, p_amount, p_currency, p_method, p_received_on, v_until);
    end if;
    update public.profiles set plan_unpaid = false, plan_income_id = coalesce(v_inc, v_new) where id = p_user;
  end if;
  select email into v_admin from public.profiles where id = auth.uid();
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'plan_unpaid', jsonb_build_object(
    'plan', v_plan, 'unpaid', v_unpaid, 'removed', v_removed,
    'amount', case when v_new is null then null else p_amount end,
    'currency', case when v_new is null then null else upper(coalesce(nullif(trim(p_currency), ''), 'USD')) end,
    'income_id', v_new));
end $function$;
revoke all on function public.admin_set_unpaid(uuid, boolean, numeric, text, text, date) from public, anon;
grant execute on function public.admin_set_unpaid(uuid, boolean, numeric, text, text, date) to authenticated;

-- an ended month keeps its income (it was paid) but forgets the link
create or replace function public.expire_plans()
returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n int;
begin
  update public.profiles set plan = 'free', plan_until = null, plan_since = null, plan_unpaid = false, plan_income_id = null
  where plan_until is not null and plan_until <= now() and plan <> 'free';
  get diagnostics n = row_count;
  update public.profiles set plan_until = null, plan_since = null, plan_unpaid = false, plan_income_id = null
  where (plan_until is not null or plan_since is not null or plan_unpaid or plan_income_id is not null) and plan = 'free';
  return n;
end $function$;
revoke all on function public.expire_plans() from public, anon, authenticated;

-- the users table also sees the current month's income, to say what «غير مدفوع» would remove
drop function if exists public.admin_plan_periods();
create function public.admin_plan_periods()
returns table (id uuid, plan_since timestamptz, plan_until timestamptz, plan_unpaid boolean,
               income_amount numeric, income_currency text)
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return query select p.id, p.plan_since, p.plan_until, p.plan_unpaid, i.amount, i.currency
    from public.profiles p left join public.income i on i.id = p.plan_income_id
    where p.plan_until is not null or p.plan_unpaid;
end $function$;
revoke all on function public.admin_plan_periods() from public, anon;
grant execute on function public.admin_plan_periods() to authenticated;
