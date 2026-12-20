-- 2026-12-20: the accounts page becomes a small accounting system (owner request).
-- Run once in Supabase > SQL Editor, BEFORE the admin.js that calls admin_accounts_report goes live. Safe to run again.
--
-- What it adds:
--   * public.income: money received, typed in by hand (payments are not wired yet). A payment gateway can later
--     write into the same table, or into public.orders, which the report already counts when status = 'paid'.
--   * expenses.category, expenses.recurring, expenses.ended_on: a recurring expense is ONE row that counts in every
--     month from the month of spent_on up to the month of ended_on (open-ended when null). Editing it changes every
--     month it covers; to change the amount from a given month on, end the old row and add a new one.
--   * public.acc_settings: one row, the base currency the page reports in and the rate of every other currency
--     (rates: {"USD": 50.5} means 1 USD = 50.5 base units). The page converts; the database keeps original amounts.
--   * admin_accounts_report(month): the month's rows plus a 12-month trend, all in original currencies.
--
-- Nothing is removed: admin_accounts_month() and the 6-argument admin_expense_save() stay, so the page that is
-- live while this runs keeps working.

create table if not exists public.income (
  id          uuid primary key default gen_random_uuid(),
  received_on date not null,
  label       text not null,
  plan        text,
  amount      numeric(12, 2) not null check (amount >= 0),
  currency    text not null default 'USD',
  method      text not null default 'bank',
  note        text,
  created_by  uuid,
  created_at  timestamptz not null default now()
);
create index if not exists income_received_on_idx on public.income (received_on);
alter table public.income enable row level security;
revoke all on public.income from anon, authenticated;

alter table public.expenses add column if not exists category  text    not null default 'other';
alter table public.expenses add column if not exists recurring boolean not null default false;
alter table public.expenses add column if not exists ended_on  date;

create table if not exists public.acc_settings (
  id            boolean primary key default true check (id),
  base_currency text not null default 'EGP',
  rates         jsonb not null default '{}'::jsonb,
  updated_at    timestamptz not null default now()
);
insert into public.acc_settings (id) values (true) on conflict (id) do nothing;
alter table public.acc_settings enable row level security;
revoke all on public.acc_settings from anon, authenticated;

-- ---------- income ----------
create or replace function public.admin_income_save(
  p_id uuid, p_received_on date, p_label text, p_plan text, p_amount numeric,
  p_currency text, p_method text, p_note text
) returns public.income
language plpgsql security definer set search_path = public as $$
declare row_out public.income; cur text := upper(coalesce(nullif(trim(p_currency), ''), 'USD'));
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_received_on is null then raise exception 'date is required'; end if;
  if coalesce(trim(p_label), '') = '' then raise exception 'label is required'; end if;
  if p_amount is null or p_amount < 0 then raise exception 'amount must be 0 or more'; end if;
  if cur !~ '^[A-Z]{3}$' then raise exception 'currency must be three letters'; end if;
  if coalesce(p_method, 'bank') not in ('bank', 'card', 'wallet', 'cash', 'other') then raise exception 'unknown method'; end if;
  if p_id is null then
    insert into public.income (received_on, label, plan, amount, currency, method, note, created_by)
    values (p_received_on, trim(p_label), nullif(trim(p_plan), ''), p_amount, cur, coalesce(p_method, 'bank'), nullif(trim(p_note), ''), auth.uid())
    returning * into row_out;
  else
    update public.income
      set received_on = p_received_on, label = trim(p_label), plan = nullif(trim(p_plan), ''), amount = p_amount,
          currency = cur, method = coalesce(p_method, 'bank'), note = nullif(trim(p_note), '')
      where id = p_id
      returning * into row_out;
  end if;
  return row_out;
end $$;

create or replace function public.admin_income_delete(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.income where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- expenses, with category and recurrence (a new overload; the 6-argument one stays) ----------
create or replace function public.admin_expense_save(
  p_id uuid, p_spent_on date, p_label text, p_amount numeric, p_currency text, p_note text,
  p_category text, p_recurring boolean, p_ended_on date
) returns public.expenses
language plpgsql security definer set search_path = public as $$
declare row_out public.expenses; cur text := upper(coalesce(nullif(trim(p_currency), ''), 'USD'));
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_spent_on is null then raise exception 'date is required'; end if;
  if coalesce(trim(p_label), '') = '' then raise exception 'label is required'; end if;
  if p_amount is null or p_amount < 0 then raise exception 'amount must be 0 or more'; end if;
  if cur !~ '^[A-Z]{3}$' then raise exception 'currency must be three letters'; end if;
  if coalesce(p_category, 'other') not in ('ai', 'hosting', 'marketing', 'salaries', 'tools', 'fees', 'other') then
    raise exception 'unknown category';
  end if;
  if p_ended_on is not null and p_ended_on < p_spent_on then raise exception 'end date is before the start date'; end if;
  if p_id is null then
    insert into public.expenses (spent_on, label, amount, currency, note, category, recurring, ended_on, created_by)
    values (p_spent_on, trim(p_label), p_amount, cur, nullif(trim(p_note), ''), coalesce(p_category, 'other'),
            coalesce(p_recurring, false), case when coalesce(p_recurring, false) then p_ended_on end, auth.uid())
    returning * into row_out;
  else
    update public.expenses
      set spent_on = p_spent_on, label = trim(p_label), amount = p_amount, currency = cur, note = nullif(trim(p_note), ''),
          category = coalesce(p_category, 'other'), recurring = coalesce(p_recurring, false),
          ended_on = case when coalesce(p_recurring, false) then p_ended_on end
      where id = p_id
      returning * into row_out;
  end if;
  return row_out;
end $$;

-- ---------- base currency and rates ----------
create or replace function public.admin_acc_settings_save(p_base text, p_rates jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare base text := upper(coalesce(nullif(trim(p_base), ''), 'EGP')); clean jsonb := '{}'::jsonb; k text; v jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if base !~ '^[A-Z]{3}$' then raise exception 'currency must be three letters'; end if;
  if p_rates is not null and jsonb_typeof(p_rates) = 'object' then
    for k, v in select * from jsonb_each(p_rates) loop
      if upper(k) ~ '^[A-Z]{3}$' and upper(k) <> base and jsonb_typeof(v) = 'number' and (v::text)::numeric > 0 then
        clean := clean || jsonb_build_object(upper(k), v);
      end if;
    end loop;
  end if;
  update public.acc_settings set base_currency = base, rates = clean, updated_at = now() where id;
  return jsonb_build_object('base_currency', base, 'rates', clean);
end $$;

-- ---------- the report ----------
-- Everything in its original currency; the page converts with acc_settings. Month boundaries are UTC.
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
    'settings', (select jsonb_build_object('base_currency', s.base_currency, 'rates', s.rates) from public.acc_settings s where s.id),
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

revoke all on function public.admin_income_save(uuid, date, text, text, numeric, text, text, text) from public, anon;
revoke all on function public.admin_income_delete(uuid) from public, anon;
revoke all on function public.admin_expense_save(uuid, date, text, numeric, text, text, text, boolean, date) from public, anon;
revoke all on function public.admin_acc_settings_save(text, jsonb) from public, anon;
revoke all on function public.admin_accounts_report(date) from public, anon;

grant execute on function public.admin_income_save(uuid, date, text, text, numeric, text, text, text) to authenticated;
grant execute on function public.admin_income_delete(uuid) to authenticated;
grant execute on function public.admin_expense_save(uuid, date, text, numeric, text, text, text, boolean, date) to authenticated;
grant execute on function public.admin_acc_settings_save(text, jsonb) to authenticated;
grant execute on function public.admin_accounts_report(date) to authenticated;
