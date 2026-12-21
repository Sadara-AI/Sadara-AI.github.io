-- 2026-12-21: the signup grant and the account lifecycle, in version control.
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- Why: everything below already existed in the live project but nowhere in this repo. The welcome
-- credits, the profile row, the cleanup on delete and the block on email changes were made by hand in
-- the dashboard, so a database rebuilt from this repo alone came up without them: no profile row, no
-- 150 credits, and no guard against an email change.
--
-- The numbers come from public.app_settings, which the owner panel edits: trial_credits is the welcome
-- grant (150 today) and trial_daily_cap is the daily cap on the outside trial (30). A missing or absurd
-- value falls back to 150.

create table if not exists public.app_settings (
  key text primary key,
  value text,
  is_secret boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;

insert into public.app_settings (key, value, is_secret) values
  ('trial_credits', '150', false),
  ('trial_daily_cap', '30', false)
on conflict (key) do nothing;

-- The signup grant: one profile row per auth user, carrying the welcome credits.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare v_credits int;
begin
  -- the admin's number wins when it is a sane integer; anything else falls back to 150
  begin
    select nullif(btrim(value),'')::int into v_credits from public.app_settings where key = 'trial_credits';
  exception when others then v_credits := null;
  end;
  if v_credits is null or v_credits < 0 or v_credits > 100000 then v_credits := 150; end if;
  insert into public.profiles (id, email, full_name, role, plan, credits, status)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), 'merchant', 'free', v_credits, 'active')
  on conflict (id) do update set email = coalesce(excluded.email, public.profiles.email), full_name = coalesce(public.profiles.full_name, excluded.full_name);
  return new;
end $function$;

-- Deleting the auth user takes the profile with it, so no orphan row is left holding credits.
create or replace function public.handle_user_deleted()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  delete from public.profiles where id = old.id;
  return old;
end $function$;

-- An account's email cannot be changed: the address is the identity the studio charges and mails.
create or replace function public.block_email_change()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.email is distinct from old.email then
    raise exception 'email_change_disabled' using hint = 'Email changes are disabled for this project.';
  end if;
  return new;
end $function$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted after delete on auth.users
  for each row execute function public.handle_user_deleted();

drop trigger if exists block_email_change_trg on auth.users;
create trigger block_email_change_trg before update of email on auth.users
  for each row execute function public.block_email_change();

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_deleted() from public, anon, authenticated;
revoke all on function public.block_email_change() from public, anon, authenticated;
