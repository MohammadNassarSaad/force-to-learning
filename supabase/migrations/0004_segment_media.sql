-- Force_to_learning: Add segment_type & media_url to segments for v1.1 inline images/media
-- and configure the public segment-media Storage bucket.

alter table public.segments
  add column if not exists segment_type text not null default 'text'
    check (segment_type in ('text', 'image', 'code'));

alter table public.segments
  add column if not exists media_url text;

-- Ensure image/code segments are never treated as collapsible headings
update public.segments
set is_heading = false
where segment_type <> 'text';

-- Create public storage bucket for segment images (idempotent)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'segment-media',
  'segment-media',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update
set public = true,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];

-- Storage policies: public read for segment-media; admin/service-role write
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'segment_media_public_read'
  ) then
    create policy "segment_media_public_read"
      on storage.objects for select
      to public
      using (bucket_id = 'segment-media');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'segment_media_admin_write'
  ) then
    create policy "segment_media_admin_write"
      on storage.objects for all
      to authenticated
      using (bucket_id = 'segment-media' and public.is_admin())
      with check (bucket_id = 'segment-media' and public.is_admin());
  end if;
end $$;
