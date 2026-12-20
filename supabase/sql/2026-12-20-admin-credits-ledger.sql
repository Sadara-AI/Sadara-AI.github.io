-- 2026-12-20: an admin credit change now shows in the customer's «حركة الرصيد».
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- admin_add_credits (the ±50 buttons on /admin#users, and the plan change, which sets the balance to the new
-- plan's credits) changed profiles.credits and wrote admin_audit, but no credit_ledger row, so the customer's
-- history never showed it and stopped adding up to the balance. It now also writes one ledger row with the change
-- actually applied (the balance never goes below 0, so a big deduction can be smaller than asked), reason 'admin',
-- which the billing page shows as «تعديل من الإدارة». Same arguments, same return value, same audit row.

create or replace function public.admin_add_credits(p_user uuid, p_delta integer)
returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare v_before int; v_credits int; v_email text; v_admin text;
begin
  if not public.is_admin() then raise exception 'not admin'; end if;
  select coalesce(credits, 0), email into v_before, v_email from public.profiles where id = p_user for update;
  update public.profiles set credits = greatest(0, coalesce(credits, 0) + p_delta) where id = p_user returning credits into v_credits;
  if v_credits is not null and v_credits <> v_before then
    insert into public.credit_ledger (user_id, delta, reason) values (p_user, v_credits - v_before, 'admin');
  end if;
  select email into v_admin from public.profiles where id = auth.uid();
  insert into public.admin_audit(admin_id, admin_email, target_id, target_email, action, details)
  values (auth.uid(), v_admin, p_user, v_email, 'add_credits', jsonb_build_object('delta', p_delta, 'result', v_credits));
  return v_credits;
end $function$;
