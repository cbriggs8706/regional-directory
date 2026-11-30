begin;

alter table public.interfaith_units
  add column website_url text check (length(website_url) <= 2048 and website_url ~* '^https?://[^[:space:]]+$'),
  add column facebook_urls text[] not null default '{}' check (public.valid_unit_facebook_urls(facebook_urls)),
  add column photo_path text check (
    split_part(photo_path, '/', 1) = stake_id::text
    and split_part(photo_path, '/', 2) = id::text
    and photo_path ~ '/[0-9a-f-]{36}\.(jpg|png|webp)$'
    and array_length(string_to_array(photo_path, '/'), 1) = 3
  );
create unique index interfaith_units_photo_path on public.interfaith_units (photo_path) where photo_path is not null;
grant update (website_url, facebook_urls, photo_path) on public.interfaith_units to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('interfaith-photos', 'interfaith-photos', false, 4194304, array['image/jpeg', 'image/png', 'image/webp']);

-- The stake prefix permits staging and cleaning up files before a unit exists or after removal.
create function directory_scope.can_manage_interfaith_photo(path text) returns boolean
language sql stable set search_path = '' as $$
  select (select directory_scope.preview_email()) is null and exists (
    select 1 from public.units
    where kind = 'stake' and id::text = split_part(path, '/', 1)
      and ((select public.directory_role()) = 'admin' or id in (select directory_scope.unit_ids()))
  )
$$;
revoke all on function directory_scope.can_manage_interfaith_photo(text) from public, anon;
grant execute on function directory_scope.can_manage_interfaith_photo(text) to authenticated;

create policy interfaith_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'interfaith-photos' and (
    exists (select 1 from public.interfaith_units where photo_path = objects.name)
    or directory_scope.can_manage_interfaith_photo(name)
  ));

create policy interfaith_photo_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'interfaith-photos'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
    and directory_scope.can_manage_interfaith_photo(name));

create policy interfaith_photo_cleanup on storage.objects for delete to authenticated
  using (bucket_id = 'interfaith-photos'
    and directory_scope.can_manage_interfaith_photo(name)
    and not exists (select 1 from public.interfaith_units where photo_path = objects.name));

notify pgrst, 'reload schema';
commit;
