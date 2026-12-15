-- Force_to_learning: Document Cover Images & Future Video Segment Support

alter table public.documents
  add column if not exists cover_image_url text;

alter table public.segments
  drop constraint if exists segments_segment_type_check;

alter table public.segments
  add constraint segments_segment_type_check
  check (segment_type in ('text', 'image', 'code', 'video'));
