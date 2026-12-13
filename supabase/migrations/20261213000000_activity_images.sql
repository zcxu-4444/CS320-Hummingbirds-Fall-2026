alter table public.activities
  add column if not exists image_url text;

create or replace function public.can_manage_activity_image(
  target_activity_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities as a
    where a.id = target_activity_id
      and a.host_id = (select auth.uid())
  );
$$;

revoke all on function public.can_manage_activity_image(uuid) from public;
grant execute on function public.can_manage_activity_image(uuid) to authenticated;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'activity-images',
  'activity-images',
  true,
  4194304,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Hosts can upload activity images" on storage.objects;
create policy "Hosts can upload activity images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'activity-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.can_manage_activity_image(
    ((storage.foldername(name))[2])::uuid
  )
);

drop policy if exists "Hosts can delete activity images" on storage.objects;
create policy "Hosts can delete activity images"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'activity-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.can_manage_activity_image(
    ((storage.foldername(name))[2])::uuid
  )
);