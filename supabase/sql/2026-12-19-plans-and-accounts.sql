-- 2026-12-19: the plans the studio sells become data, and the accounts page gets its expense table.
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- Why: the two admin screens the owner asked for need real storage. The plans he edits must live somewhere
-- the site can read (today they are a static list in src/data.ts), and the costs he types in by hand need a
-- table of their own. Nothing here changes what a visitor sees: the public pricing page still reads the
-- static list until a later slice moves it to this table.
--
-- The accounts page reads three things that already exist: jobs.credits (what was actually spent),
-- profiles.plan (who is on which plan) and profiles.status (a suspended account is not counted). There is
-- no payments table yet, so nothing here reports cash collected; the page labels the plan total as the value
-- of the subscriptions, not as money received.

create table if not exists public.plans (
  id         text primary key,
  name       text not null,
  latin      text not null default '',
  blurb      text not null default '',
  monthly    numeric(10, 2) not null default 0,
  yearly     numeric(10, 2) not null default 0,
  currency   text not null default 'USD',
  credits    integer not null default 0,
  features   jsonb not null default '[]'::jsonb,
  featured   boolean not null default false,
  active     boolean not null default true,
  sort       integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id         uuid primary key default gen_random_uuid(),
  spent_on   date not null,
  label      text not null,
  amount     numeric(12, 2) not null check (amount >= 0),
  currency   text not null default 'USD',
  note       text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists expenses_spent_on_idx on public.expenses (spent_on);

alter table public.plans enable row level security;
alter table public.expenses enable row level security;

-- the site may read the plans that are on sale, and admins may read them all; every write goes through
-- the admin_* functions below, which check is_admin() themselves
drop policy if exists plans_read_active on public.plans;
create policy plans_read_active on public.plans for select using (active or public.is_admin());
grant select on public.plans to anon, authenticated;
revoke insert, update, delete on public.plans from anon, authenticated;
revoke all on public.expenses from anon, authenticated;

create or replace function public.admin_plans_list()
returns setof public.plans
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query select * from public.plans order by sort, id;
end $$;

create or replace function public.admin_plan_save(
  p_id text, p_name text, p_latin text, p_blurb text,
  p_monthly numeric, p_yearly numeric, p_currency text,
  p_credits integer, p_features jsonb, p_featured boolean, p_active boolean, p_sort integer
) returns public.plans
language plpgsql security definer set search_path = public as $$
declare row_out public.plans;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_id is null or btrim(p_id) = '' then raise exception 'plan id is required'; end if;
  insert into public.plans (id, name, latin, blurb, monthly, yearly, currency, credits, features, featured, active, sort, updated_at)
  values (btrim(p_id), coalesce(p_name, ''), coalesce(p_latin, ''), coalesce(p_blurb, ''),
          coalesce(p_monthly, 0), coalesce(p_yearly, 0), coalesce(p_currency, 'USD'),
          coalesce(p_credits, 0), coalesce(p_features, '[]'::jsonb), coalesce(p_featured, false),
          coalesce(p_active, true), coalesce(p_sort, 0), now())
  on conflict (id) do update set
    name = excluded.name, latin = excluded.latin, blurb = excluded.blurb,
    monthly = excluded.monthly, yearly = excluded.yearly, currency = excluded.currency,
    credits = excluded.credits, features = excluded.features, featured = excluded.featured,
    active = excluded.active, sort = excluded.sort, updated_at = now()
  returning * into row_out;
  return row_out;
end $$;

-- a plan that has subscribers is never deleted: the call is refused and reports how many accounts hold it,
-- so the page can offer archiving (active = false) instead of a hard delete
create or replace function public.admin_plan_delete(p_id text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select count(*) into n from public.profiles where plan = p_id;
  if n > 0 then
    return jsonb_build_object('ok', false, 'subscribers', n, 'reason', 'has_subscribers');
  end if;
  delete from public.plans where id = p_id;
  return jsonb_build_object('ok', true, 'subscribers', 0);
end $$;

create or replace function public.admin_expense_save(
  p_id uuid, p_spent_on date, p_label text, p_amount numeric, p_currency text, p_note text
) returns public.expenses
language plpgsql security definer set search_path = public as $$
declare row_out public.expenses;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_id is null then
    insert into public.expenses (spent_on, label, amount, currency, note, created_by)
    values (p_spent_on, p_label, p_amount, coalesce(p_currency, 'USD'), p_note, auth.uid())
    returning * into row_out;
  else
    update public.expenses
      set spent_on = p_spent_on, label = p_label, amount = p_amount,
          currency = coalesce(p_currency, 'USD'), note = p_note
      where id = p_id
      returning * into row_out;
  end if;
  return row_out;
end $$;

create or replace function public.admin_expense_delete(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.expenses where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- one month of the accounts page: who is on which plan, what the credits actually spent were, and the
-- expenses typed in. The plan total is the value of the active subscriptions, not cash collected.
create or replace function public.admin_accounts_month(p_month date)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  lo timestamptz; hi timestamptz;
  by_plan jsonb; spent integer; exp jsonb; total_exp numeric;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  lo := date_trunc('month', p_month::timestamp);
  hi := lo + interval '1 month';

  select coalesce(jsonb_agg(row_to_json(x) order by x.sort, x.id), '[]'::jsonb) into by_plan from (
    select p.id, p.name, p.monthly, p.currency, p.sort,
           count(pr.id)::int as subscribers,
           (count(pr.id) * p.monthly) as value
    from public.plans p
    left join public.profiles pr
      on pr.plan = p.id and coalesce(pr.status, 'active') <> 'suspended'
    group by p.id, p.name, p.monthly, p.currency, p.sort
  ) x;

  select coalesce(sum(credits), 0)::int into spent
    from public.jobs
    where status = 'done'
      and coalesce(refunded, false) = false
      and created_at >= lo and created_at < hi;

  select coalesce(jsonb_agg(row_to_json(e) order by e.spent_on desc), '[]'::jsonb), coalesce(sum(e.amount), 0)
    into exp, total_exp
    from public.expenses e
    where e.spent_on >= lo::date and e.spent_on < hi::date;

  return jsonb_build_object(
    'month', to_char(lo, 'YYYY-MM'),
    'plans', by_plan,
    'credits_spent', spent,
    'expenses', exp,
    'expenses_total', total_exp
  );
end $$;

revoke all on function public.admin_plans_list() from public, anon;
revoke all on function public.admin_plan_save(text, text, text, text, numeric, numeric, text, integer, jsonb, boolean, boolean, integer) from public, anon;
revoke all on function public.admin_plan_delete(text) from public, anon;
revoke all on function public.admin_expense_save(uuid, date, text, numeric, text, text) from public, anon;
revoke all on function public.admin_expense_delete(uuid) from public, anon;
revoke all on function public.admin_accounts_month(date) from public, anon;

grant execute on function public.admin_plans_list() to authenticated;
grant execute on function public.admin_plan_save(text, text, text, text, numeric, numeric, text, integer, jsonb, boolean, boolean, integer) to authenticated;
grant execute on function public.admin_plan_delete(text) to authenticated;
grant execute on function public.admin_expense_save(uuid, date, text, numeric, text, text) to authenticated;
grant execute on function public.admin_expense_delete(uuid) to authenticated;
grant execute on function public.admin_accounts_month(date) to authenticated;
