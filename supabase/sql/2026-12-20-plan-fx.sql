-- 2026-12-20: the pricing page may read today's dollar rate for riyals and pounds.
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- Why: the country switcher on /pricing always shows (owner request). A plan with no price the owner set for
-- Saudi Arabia or Egypt shows its dollar price converted with the daily rates the accounts page already keeps
-- (acc_settings, refreshed by the sadara-fx-daily cron job). acc_settings stays admin-only: this function
-- returns only how many SAR and EGP one US dollar buys, which is public information anyway.
--
-- acc_settings.rates says how many base units one unit of a currency is; the base itself is 1.
-- Returns for example {"SAR": 3.75, "EGP": 49.6, "at": "2026-12-20T00:30:00Z"}; a currency with no rate is left out.

create or replace function public.plan_fx()
returns jsonb
language sql stable security definer set search_path = public as $$
  with s as (select base_currency, rates, rates_at from public.acc_settings where id limit 1),
  r as (
    select c,
      case when c = s.base_currency then 1::numeric else nullif(s.rates->>c, '')::numeric end as v
    from s, unnest(array['USD', 'SAR', 'EGP']) as c
  ),
  usd as (select v from r where c = 'USD' and v > 0)
  select coalesce(jsonb_object_agg(r.c, round(usd.v / r.v, 4)) filter (where r.c <> 'USD' and r.v > 0), '{}'::jsonb)
         || jsonb_build_object('at', (select rates_at from s))
  from r, usd
$$;

revoke all on function public.plan_fx() from public;
grant execute on function public.plan_fx() to anon, authenticated;
