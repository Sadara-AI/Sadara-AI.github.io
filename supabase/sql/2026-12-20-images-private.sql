-- Generated images are never public (owner request, 2026-12-20): the «خاصة / في المعرض» badge was removed from «صوري».
-- Every image goes back to private, and nobody can publish one any more by calling the function directly.
-- With no public rows, the storage policy «generated public gallery read» and images_public_read match nothing.

update public.images set is_public = false where is_public;

revoke execute on function public.set_image_public(uuid, boolean) from public, anon, authenticated;
