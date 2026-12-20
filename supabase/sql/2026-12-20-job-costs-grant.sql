-- 2026-12-20: let the generate function write job_costs.
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- job_costs stayed empty: service_role had no table privileges on it (insert/update/select all false).
-- Bypassing RLS does not bypass grants, so every upsert from generate was refused, and generate ignores
-- that error on purpose (a failed cost write must never fail the image). Customers still cannot read it:
-- anon and authenticated keep no privileges, and RLS stays on with no policies.

grant select, insert, update on public.job_costs to service_role;
