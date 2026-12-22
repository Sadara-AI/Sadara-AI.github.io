-- Deploy only with owner approval. This adds owner access to sign product images;
-- it does not alter the bucket's public flag, existing objects, or product rows.
begin;
create policy products_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'products' and (storage.foldername(name))[1] = (select auth.uid())::text);
commit;

-- Rollout: verify signed reads on the existing bucket first. Then use Storage >
-- Products > Edit bucket and turn "Public bucket" off. Verify owner views in
-- Products and Studio; verify an unauthenticated fixture gets no original image.
-- Rollback: switch "Public bucket" back on first, revert the signed-read client
-- if necessary, then: drop policy products_owner_read on storage.objects;
