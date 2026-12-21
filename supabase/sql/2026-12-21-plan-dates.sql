-- 2026-12-21: edit a paid month's start and end from /admin#users. Run once in Supabase > SQL Editor, after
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

-- /admin «غير مدفوع»: a paid month that was not paid ends now. The account moves to the free plan and keeps its
-- credits, as when a month runs out (owner rule, 2026-12-21); the owner can still lower the balance by hand.
create or replace function public.admin_end_plan(p_user uuid)
returns void
language plpgsql security definer set search_path to 'public' as $function$
declare v_plan text; v_since timestamptz; v_until timestamptz; v_email text; v_admin text;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  select plan, plan_since, plan_until, email into v_plan, v_since, v_until, v_email
    from public.profiles where id = p_user for update;
  if not found then raise exception 'unknown account'; end if;
  if coalesce(v_plan, 'free') = 'free' then raise exception 'the account is already on the free plan'; end if;
  update public.profiles set plan = 'free', plan_since = null, plan_until = null where id = p_user;
  select email into v_admin from public.profiles where id = auth.uid();
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'plan_end', jsonb_build_object(
    'plan', v_plan, 'was_since', v_since, 'was_until', v_until));
end $function$;
revoke all on function public.admin_end_plan(uuid) from public, anon;
grant execute on function public.admin_end_plan(uuid) to authenticated;
