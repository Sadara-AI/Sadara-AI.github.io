-- 2026-12-21: a paid month recorded in /admin is also income. Run once in Supabase > SQL Editor, after
-- 2026-12-21-plan-dates.sql. Safe to run again.
--
-- Owner decision (2026-12-21): «شهر مدفوع» asks for the amount, currency and method (pre-filled with the plan's price)
-- and adds that payment to public.income in the same call, so a month and its income are never saved one without the
-- other. An amount of 0 (a gift month) records no income.

-- the two-argument version is replaced; calls that pass only the user and the plan still work (no income)
drop function if exists public.admin_plan_month(uuid, text);
create or replace function public.admin_plan_month(
  p_user uuid, p_plan text,
  p_amount numeric default null, p_currency text default null, p_method text default null, p_received_on date default null
) returns timestamptz
language plpgsql security definer set search_path to 'public' as $function$
declare v_until timestamptz; v_email text; v_admin text; v_name text; v_income uuid;
        cur text := upper(coalesce(nullif(trim(p_currency), ''), 'USD'));
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'amount must be 0 or more'; end if;
  if cur !~ '^[A-Z]{3}$' then raise exception 'currency must be three letters'; end if;
  if coalesce(p_method, 'bank') not in ('bank', 'card', 'wallet', 'cash', 'other') then raise exception 'unknown method'; end if;
  v_until := public.grant_plan_month(p_user, p_plan);
  select email into v_email from public.profiles where id = p_user;
  select email into v_admin from public.profiles where id = auth.uid();
  if p_amount is not null and p_amount > 0 then
    select name into v_name from public.plans where id = p_plan;
    insert into public.income (received_on, label, plan, amount, currency, method, note, created_by)
    values (coalesce(p_received_on, current_date), 'اشتراك ' || coalesce(v_name, p_plan) || ' — ' || coalesce(v_email, ''),
            p_plan, p_amount, cur, coalesce(p_method, 'bank'), 'شهر مدفوع حتى ' || to_char(v_until, 'YYYY-MM-DD'), auth.uid())
    returning id into v_income;
  end if;
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'plan_month', jsonb_build_object(
    'plan', p_plan, 'until', v_until, 'amount', p_amount, 'currency', case when p_amount is null then null else cur end,
    'income_id', v_income));
  return v_until;
end $function$;
revoke all on function public.admin_plan_month(uuid, text, numeric, text, text, date) from public, anon;
grant execute on function public.admin_plan_month(uuid, text, numeric, text, text, date) to authenticated;
