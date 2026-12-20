-- 2026-12-20: each plan can carry its own price for Saudi Arabia (SAR) and Egypt (EGP).
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- Why: the owner sells in Saudi riyals and Egyptian pounds as well as dollars, with round local prices he
-- sets himself (not a daily conversion). The plan's own monthly/yearly/currency stays the price for every
-- other country. The pricing page picks the visitor's country and shows that country's price.
--
-- prices is keyed by country code, for example
--   {"SA": {"currency": "SAR", "monthly": 75, "yearly": 675}, "EG": {"currency": "EGP", "monthly": 499, "yearly": 4490}}
-- A country with no entry has no local price for that plan.

alter table public.plans add column if not exists prices jsonb not null default '{}'::jsonb;

-- the save function gains p_prices; the old 12-argument version is dropped so there is only one.
-- p_prices null (an older admin page still open) keeps the prices the plan already has.
drop function if exists public.admin_plan_save(text, text, text, text, numeric, numeric, text, integer, jsonb, boolean, boolean, integer);

create or replace function public.admin_plan_save(
  p_id text, p_name text, p_latin text, p_blurb text,
  p_monthly numeric, p_yearly numeric, p_currency text,
  p_credits integer, p_features jsonb, p_featured boolean, p_active boolean, p_sort integer,
  p_prices jsonb default null
) returns public.plans
language plpgsql security definer set search_path = public as $$
declare row_out public.plans;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_id is null or btrim(p_id) = '' then raise exception 'plan id is required'; end if;
  if p_prices is not null and jsonb_typeof(p_prices) <> 'object' then raise exception 'prices must be an object'; end if;
  insert into public.plans (id, name, latin, blurb, monthly, yearly, currency, credits, features, featured, active, sort, prices, updated_at)
  values (btrim(p_id), coalesce(p_name, ''), coalesce(p_latin, ''), coalesce(p_blurb, ''),
          coalesce(p_monthly, 0), coalesce(p_yearly, 0), coalesce(p_currency, 'USD'),
          coalesce(p_credits, 0), coalesce(p_features, '[]'::jsonb), coalesce(p_featured, false),
          coalesce(p_active, true), coalesce(p_sort, 0), coalesce(p_prices, '{}'::jsonb), now())
  on conflict (id) do update set
    name = excluded.name, latin = excluded.latin, blurb = excluded.blurb,
    monthly = excluded.monthly, yearly = excluded.yearly, currency = excluded.currency,
    credits = excluded.credits, features = excluded.features, featured = excluded.featured,
    active = excluded.active, sort = excluded.sort,
    prices = coalesce(p_prices, public.plans.prices),
    updated_at = now()
  returning * into row_out;
  return row_out;
end $$;

grant execute on function public.admin_plan_save(text, text, text, text, numeric, numeric, text, integer, jsonb, boolean, boolean, integer, jsonb) to authenticated;
