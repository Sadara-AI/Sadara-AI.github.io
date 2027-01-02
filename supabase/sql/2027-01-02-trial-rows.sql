-- 2027-01-02: let the guest trial record what it cost.
-- Applied to the live project on 2027-01-02. Safe to run again.
--
-- Why: the trial branch in the generate function writes a session, an image and a cost row for every guest image,
-- so the owner's figures stop showing zero guests and zero cost while guests are being served. A guest has no
-- user_id, and jobs.user_id is NOT NULL, so there is no jobs row to hang the cost on. The foreign key from
-- job_costs to jobs is what stops a guest cost row existing; job_id stays the primary key and still holds a fresh
-- uuid. What is lost: deleting a job no longer deletes its cost row with it, which nothing does today.

alter table public.job_costs drop constraint if exists job_costs_job_id_fkey;

comment on column public.job_costs.job_id is 'The job that made the image, or a fresh uuid for a guest trial image (which has no jobs row: jobs.user_id is NOT NULL).';

-- The function writes those rows with the service role, and bypassing RLS does not bypass grants: sessions had no
-- INSERT for service_role, so the first live trial made its image and then logged "permission denied for table
-- sessions" while the visitor kept their picture. images and job_costs already had theirs.
grant insert on public.sessions to service_role;
