-- 2026-12-30: record whether the visitor was signed in when a generation started.
-- Applied to the live project on 2026-12-30. Run statement by statement if replayed. Safe to run again.
--
-- Why: sessions.user_id is rewritten by claim_demo() when a guest later signs in, so a guest
-- generation silently turns into a signed-in one and the guest count can only shrink. This column
-- is written once on insert and locked afterwards, so history cannot be rewritten.
-- Old rows stay NULL on purpose: there is no honest way to recover them, so any daily series
-- built from this column starts on 2026-12-30.

alter table public.sessions add column if not exists signed_in_at_start boolean;

create or replace function public.sessions_set_signed_in_at_start() returns trigger language plpgsql security definer set search_path to 'public' as $fn$ begin new.signed_in_at_start := (new.user_id is not null) or (auth.uid() is not null); return new; end $fn$;

create or replace function public.sessions_lock_signed_in_at_start() returns trigger language plpgsql security definer set search_path to 'public' as $fn$ begin new.signed_in_at_start := old.signed_in_at_start; return new; end $fn$;

create or replace trigger sessions_set_signed_in_at_start before insert on public.sessions for each row execute function public.sessions_set_signed_in_at_start();

create or replace trigger sessions_lock_signed_in_at_start before update on public.sessions for each row execute function public.sessions_lock_signed_in_at_start();

comment on column public.sessions.signed_in_at_start is 'Whether the visitor was signed in when the generation started. Set by trigger on insert and immutable afterwards. NULL on rows created before 2026-12-30 (not backfilled).';

-- admin_generations_today(): the one line on the admin overview. Counts today's generations by the
-- flag above, and reads the trial cap so a full day is obvious at a glance.
-- The trial cap is daily and site-wide: trial_claim() allows one claim per IP per Cairo day and
-- refuses once the day's claims reach trial_daily_cap (30), so the 31st guest of the day is refused.
create or replace function public.admin_generations_today()
 returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare r jsonb;
begin
if not public.is_admin() then raise exception 'not authorized'; end if;
select jsonb_build_object(
 'guest', (select count(*) from public.sessions where signed_in_at_start is false and created_at >= (date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo')),
 'signedin', (select count(*) from public.sessions where signed_in_at_start is true and created_at >= (date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo')),
 'cap', coalesce((select nullif(btrim(value),'')::int from public.app_settings where key='trial_daily_cap'), 30)
) into r;
return r;
end $fn$;
