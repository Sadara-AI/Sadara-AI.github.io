-- 2026-12-20: «حركة الرصيد» on /app/billing, one row per photo session instead of one per image.
-- Run once in Supabase > SQL Editor. Safe to run again.
--
-- The ledger writes a -30 for every image as it starts and a +30 when one fails, so a 4-pose shoot was 4 to 8
-- anonymous lines. my_credit_history() groups the caller's ledger by session (rows without a session stay single),
-- newest first, one page at a time, and adds what the page shows for a session: images made, images failed,
-- what was charged and refunded, the model, background, quality and the first image's thumbnail.
-- used_since is the net spend since p_since (charges minus refunds); the page passes the start of this month.
--
-- SECURITY INVOKER: it runs with the caller's own rights, so RLS limits every table to their rows, and it also
-- filters on auth.uid(). Nothing here is readable that the page could not already read row by row.

create or replace function public.my_credit_history(p_offset int default 0, p_limit int default 10, p_since timestamptz default null)
returns jsonb
language sql stable security invoker set search_path = public as $$
  with mine as (
    select l.id, l.delta, l.reason, l.session_id, l.created_at, coalesce(l.session_id, l.id) as k
    from public.credit_ledger l
    where l.user_id = auth.uid()
  ),
  groups as (
    select k, max(session_id::text)::uuid as session_id, min(reason) as reason,
           max(created_at) as at, min(created_at) as started,
           sum(delta) as net,
           -sum(delta) filter (where delta < 0) as charged,
           coalesce(sum(delta) filter (where delta > 0 and session_id is not null), 0) as refunded,
           count(*) filter (where delta < 0 and session_id is not null) as charges
    from mine group by k
  ),
  page as (
    select * from groups order by at desc, k
    offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 10), 1), 50)
  )
  select jsonb_build_object(
    'total', (select count(*) from groups),
    'used_since', coalesce((select -sum(delta) from mine where session_id is not null and p_since is not null and created_at >= p_since), 0),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.k, 'session_id', p.session_id, 'reason', p.reason, 'at', p.at,
        'net', p.net, 'charged', coalesce(p.charged, 0), 'refunded', p.refunded, 'charges', p.charges,
        'images', (select count(*) from public.images i where p.session_id is not null and i.session_id = p.session_id),
        'failed', (select count(*) from public.jobs j where p.session_id is not null and j.session_id = p.session_id and j.status = 'failed'),
        'thumb', (select coalesce(i.thumb_url, i.url) from public.images i
                  where p.session_id is not null and i.session_id = p.session_id order by i.created_at limit 1),
        'model', s.model_key, 'background', s.background_key,
        'quality', (select string_agg(distinct j.quality, '/') from public.jobs j where p.session_id is not null and j.session_id = p.session_id)
      ) order by p.at desc, p.k)
      from page p left join public.sessions s on s.id = p.session_id), '[]'::jsonb)
  );
$$;

revoke all on function public.my_credit_history(int, int, timestamptz) from public, anon;
grant execute on function public.my_credit_history(int, int, timestamptz) to authenticated;
