-- Part and car photos: one private bucket, one folder per company
-- (shop-files/<shop_id>/parts/<part_id>.jpg, shop-files/<shop_id>/vehicles/<vehicle_id>.jpg).
-- A signed-in user reads and writes only their own company's folder.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-files', 'shop-files', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy shop_files_read on storage.objects for select to authenticated
  using (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);
create policy shop_files_add on storage.objects for insert to authenticated
  with check (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);
create policy shop_files_replace on storage.objects for update to authenticated
  using (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text)
  with check (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);
create policy shop_files_remove on storage.objects for delete to authenticated
  using (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);

commit;
