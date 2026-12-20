-- 2026-12-20: exchange rates update themselves once a day.
-- Run once in Supabase > SQL Editor, after 2026-12-20-accounts-system.sql. Safe to run again.
--
-- What it adds:
--   * acc_settings.rates_auto (on by default), rates_at (the provider's own update time), rates_checked_at and
--     rates_error (the last attempt and why it failed, shown in the «أسعار الصرف» popup).
--   * fx_refresh(p_force): reads https://open.er-api.com/v6/latest/<base> (ExchangeRate-API's free feed, no key,
--     updated once a day around 00:00 UTC) with the http extension, and stores «1 X = rate base» for every currency
--     the accounts use (the ones in rates, income and expenses, plus USD and SAR). A currency the feed lacks keeps
--     its typed rate. Without p_force it does nothing while rates_auto is off. Never callable by clients.
--   * admin_fx_refresh(): the «تحديث الآن» button (admin only), works even with auto off.
--   * admin_acc_settings_save(base, rates, auto): saves the switch too, and refreshes at once when auto is on,
--     so a new base currency gets its rates straight away. The 2-argument version stays for older pages.
--   * a pg_cron job, sadara-fx-daily, at 00:30 UTC every day.
--   * admin_accounts_report: settings now carries the new fields; nothing else changed.
-- Nothing about the user or the business is sent: the request is a bare GET with the base currency code.

create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

alter table public.acc_settings add column if not exists rates_auto boolean not null default true;
alter table public.acc_settings add column if not exists rates_at timestamptz;
alter table public.acc_settings add column if not exists rates_checked_at timestamptz;
alter table public.acc_settings add column if not exists rates_error text;

create or replace function public.fx_refresh(p_force boolean default false)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  s public.acc_settings%rowtype;
  res extensions.http_response;
  body jsonb;
  curs text[];
  c text;
  r numeric;
  fresh jsonb;
begin
  select * into s from public.acc_settings where id;
  if not found then return null; end if;
  if not p_force and not s.rates_auto then return to_jsonb(s) - 'id'; end if;

  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '15');
    res := extensions.http_get('https://open.er-api.com/v6/latest/' || s.base_currency);
    if res.status <> 200 then raise exception 'rates service answered %', res.status; end if;
    body := res.content::jsonb;
    if body->>'result' <> 'success' or jsonb_typeof(body->'rates') <> 'object' then
      raise exception 'rates service: %', coalesce(body->>'error-type', 'unexpected answer');
    end if;

    select array_agg(distinct x) into curs from (
      select jsonb_object_keys(s.rates) as x
      union select upper(currency) from public.income
      union select upper(currency) from public.expenses
      union select unnest(array['USD', 'SAR'])
    ) q where x ~ '^[A-Z]{3}$' and x <> s.base_currency;

    fresh := s.rates;
    foreach c in array coalesce(curs, '{}') loop
      r := nullif(body->'rates'->>c, '')::numeric;
      -- the feed says how much of c one base unit buys; the page wants how many base units one c is
      if r is not null and r > 0 then
        fresh := fresh || jsonb_build_object(c, round(1 / r, case when 1 / r >= 1 then 4 else 8 end));
      end if;
    end loop;

    update public.acc_settings set
      rates = fresh,
      rates_at = to_timestamp(nullif(body->>'time_last_update_unix', '')::bigint),
      rates_checked_at = now(), rates_error = null, updated_at = now()
    where id;
  exception when others then
    update public.acc_settings set rates_checked_at = now(), rates_error = left(sqlerrm, 300) where id;
  end;

  return (select to_jsonb(a) - 'id' from public.acc_settings a where a.id);
end $$;

create or replace function public.admin_fx_refresh()
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return public.fx_refresh(true);
end $$;

create or replace function public.admin_acc_settings_save(p_base text, p_rates jsonb, p_auto boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_acc_settings_save(p_base, p_rates);
  update public.acc_settings set rates_auto = coalesce(p_auto, true) where id;
  if coalesce(p_auto, true) then return public.fx_refresh(true); end if;
  return (select to_jsonb(a) - 'id' from public.acc_settings a where a.id);
end $$;

-- ---------- the report (settings line only) ----------
create or replace function public.admin_accounts_report(p_month date)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare lo date; hi date; t0 date;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  lo := date_trunc('month', p_month)::date;
  hi := (lo + interval '1 month')::date;
  t0 := (lo - interval '11 months')::date;

  return jsonb_build_object(
    'month', to_char(lo, 'YYYY-MM'),
    'settings', (select to_jsonb(s) - 'id' from public.acc_settings s where s.id),
    'income', (select coalesce(jsonb_agg(to_jsonb(i) order by i.received_on desc, i.created_at desc), '[]'::jsonb)
               from public.income i where i.received_on >= lo and i.received_on < hi),
    'expenses', (select coalesce(jsonb_agg(to_jsonb(e) order by e.recurring desc, e.spent_on desc, e.created_at desc), '[]'::jsonb)
                 from public.expenses e
                 where (not e.recurring and e.spent_on >= lo and e.spent_on < hi)
                    or (e.recurring and e.spent_on < hi and (e.ended_on is null or e.ended_on >= lo))),
    'orders_usd', coalesce((select sum(o.amount_usd) from public.orders o
                            where o.status = 'paid' and o.created_at >= lo and o.created_at < hi), 0),
    'orders_count', (select count(*) from public.orders o where o.status = 'paid' and o.created_at >= lo and o.created_at < hi),
    'ai_cost_usd', coalesce((select sum(c.cost_usd) from public.job_costs c where c.created_at >= lo and c.created_at < hi), 0),
    'ai_images', (select count(c.cost_usd) from public.job_costs c where c.created_at >= lo and c.created_at < hi),
    'credits_spent', coalesce((select sum(j.credits) from public.jobs j
                               where j.status = 'done' and coalesce(j.refunded, false) = false
                                 and j.created_at >= lo and j.created_at < hi), 0),
    'trend', (select coalesce(jsonb_agg(m.row order by m.k), '[]'::jsonb) from (
      select g::date as k, jsonb_build_object(
        'month', to_char(g, 'YYYY-MM'),
        'income', (select coalesce(jsonb_object_agg(x.cur, x.total), '{}'::jsonb) from (
                     select upper(i.currency) as cur, sum(i.amount) as total from public.income i
                     where i.received_on >= g::date and i.received_on < (g + interval '1 month')::date group by 1) x),
        'expenses', (select coalesce(jsonb_object_agg(x.cur, x.total), '{}'::jsonb) from (
                     select upper(e.currency) as cur, sum(e.amount) as total from public.expenses e
                     where (not e.recurring and e.spent_on >= g::date and e.spent_on < (g + interval '1 month')::date)
                        or (e.recurring and e.spent_on < (g + interval '1 month')::date and (e.ended_on is null or e.ended_on >= g::date))
                     group by 1) x),
        'orders_usd', coalesce((select sum(o.amount_usd) from public.orders o
                                where o.status = 'paid' and o.created_at >= g and o.created_at < g + interval '1 month'), 0),
        'ai_cost_usd', coalesce((select sum(c.cost_usd) from public.job_costs c
                                 where c.created_at >= g and c.created_at < g + interval '1 month'), 0)
      ) as row
      from generate_series(t0::timestamp, lo::timestamp, interval '1 month') g
    ) m)
  );
end $$;

revoke all on function public.fx_refresh(boolean) from public, anon, authenticated;
revoke all on function public.admin_fx_refresh() from public, anon;
revoke all on function public.admin_acc_settings_save(text, jsonb, boolean) from public, anon;
revoke all on function public.admin_accounts_report(date) from public, anon;
grant execute on function public.admin_fx_refresh() to authenticated;
grant execute on function public.admin_acc_settings_save(text, jsonb, boolean) to authenticated;
grant execute on function public.admin_accounts_report(date) to authenticated;

-- daily, just after the feed updates; scheduling the same name again replaces the job
select cron.schedule('sadara-fx-daily', '30 0 * * *', $job$select public.fx_refresh(false)$job$);

-- fill the rates now
select public.fx_refresh(false);
