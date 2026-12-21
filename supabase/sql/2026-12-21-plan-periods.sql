-- 2026-12-21: monthly plan periods. Run once in Supabase > SQL Editor. Safe to run again.
--
-- Owner decisions (2026-12-21): plans are monthly; a paid month resets the balance to the plan's monthly credits
-- (unused credits do not carry over); a plan that is not renewed runs to the end of its paid month, then the account
-- drops to the free plan and keeps whatever credits it still has. The payment company is not chosen yet, so today a
-- month is granted by hand from /admin after a transfer; the payment webhook will call grant_plan_month() later.
--
-- profiles.plan_until: the end of the paid month. null means no end: the free plan, or a plan set by hand with
-- admin_set_plan (the dropdown on /admin), which keeps working as before.

alter table public.profiles add column if not exists plan_until timestamptz;

-- only the functions below change it: a signed-in customer updating their own row (their name, say) cannot clear it
-- to keep a paid plan forever. Inside a security definer function current_user is the owner, so they pass.
create or replace function public.guard_plan_until()
returns trigger language plpgsql as $function$
begin
  if new.plan_until is distinct from old.plan_until and current_user in ('authenticated', 'anon') then
    raise exception 'plan_until is read-only';
  end if;
  return new;
end $function$;
drop trigger if exists guard_plan_until on public.profiles;
create trigger guard_plan_until before update on public.profiles for each row execute function public.guard_plan_until();

-- one paid month of a plan. Renewing the same plan before it ends adds a month to its end, so paying early loses no
-- days; a new plan, or one that already ended, starts now. Not callable from the browser: only admin_plan_month()
-- below and, later, the payment webhook (service role) call it.
create or replace function public.grant_plan_month(p_user uuid, p_plan text)
returns timestamptz
language plpgsql security definer set search_path to 'public' as $function$
declare v_credits int; v_before int; v_plan text; v_until timestamptz; v_new timestamptz;
begin
  if p_plan is null or p_plan in ('free', 'starter') then raise exception 'a paid plan is required'; end if;
  select credits into v_credits from public.plans where id = p_plan;
  if v_credits is null then raise exception 'unknown plan %', p_plan; end if;
  select coalesce(credits, 0), plan, plan_until into v_before, v_plan, v_until from public.profiles where id = p_user for update;
  if not found then raise exception 'unknown account'; end if;
  v_new := case when v_plan = p_plan and v_until > now() then v_until else now() end + interval '1 month';
  update public.profiles set plan = p_plan, plan_until = v_new, credits = v_credits where id = p_user;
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

-- /admin «شهر مدفوع»: the owner grants one paid month after a payment, with an audit row
create or replace function public.admin_plan_month(p_user uuid, p_plan text)
returns timestamptz
language plpgsql security definer set search_path to 'public' as $function$
declare v_until timestamptz; v_email text; v_admin text;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  v_until := public.grant_plan_month(p_user, p_plan);
  select email into v_email from public.profiles where id = p_user;
  select email into v_admin from public.profiles where id = auth.uid();
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'plan_month', jsonb_build_object('plan', p_plan, 'until', v_until));
  return v_until;
end $function$;
revoke all on function public.admin_plan_month(uuid, text) from public, anon;
grant execute on function public.admin_plan_month(uuid, text) to authenticated;

-- the end of each account's paid month, for the users table on /admin
create or replace function public.admin_plan_periods()
returns table (id uuid, plan_until timestamptz)
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  return query select p.id, p.plan_until from public.profiles p where p.plan_until is not null;
end $function$;
revoke all on function public.admin_plan_periods() from public, anon;
grant execute on function public.admin_plan_periods() to authenticated;

-- a paid month that ended without renewal: back to the free plan, credits kept. Runs every hour (below).
create or replace function public.expire_plans()
returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n int;
begin
  update public.profiles set plan = 'free', plan_until = null
  where plan_until is not null and plan_until <= now() and plan <> 'free';
  get diagnostics n = row_count;
  update public.profiles set plan_until = null where plan_until is not null and plan = 'free';
  return n;
end $function$;
revoke all on function public.expire_plans() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('sadara-expire-plans', '5 * * * *', 'select public.expire_plans()');
