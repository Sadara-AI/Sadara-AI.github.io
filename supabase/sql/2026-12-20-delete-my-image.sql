-- A user deletes one of their own images from «صوري» (owner request, 2026-12-20).
-- The row is kept and marked deleted_at, so the admin figures and the credit history still count the image as made;
-- the files themselves are removed by the client right after (storage policy «generated owner delete»).
-- Every list of a user's images filters deleted_at is null.

alter table public.images add column if not exists deleted_at timestamptz;

create or replace function public.delete_my_image(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.images;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;
  -- the owner check is in the filter: nobody marks someone else's image
  update public.images
     set deleted_at = now(), is_public = false
   where id = p_id and user_id = auth.uid() and deleted_at is null
  returning * into r;
  if r.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'paths',
    (select coalesce(jsonb_agg(p), '[]'::jsonb) from unnest(array[r.url, r.thumb_url]) p
      where p is not null and p <> '' and p not like 'https:%'));
end;
$$;

revoke all on function public.delete_my_image(uuid) from public, anon;
grant execute on function public.delete_my_image(uuid) to authenticated;
