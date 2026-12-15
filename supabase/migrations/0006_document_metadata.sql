-- Force_to_learning: Rich Document Metadata & 'course' doc_type support

alter table public.documents
  drop constraint if exists documents_doc_type_check;

alter table public.documents
  add constraint documents_doc_type_check
  check (doc_type in ('article', 'book', 'course'));

alter table public.documents
  add column if not exists author text,
  add column if not exists description text,
  add column if not exists published_at text,
  add column if not exists level text,
  add column if not exists tags jsonb not null default '[]'::jsonb,
  add column if not exists metadata jsonb not null default '{}'::jsonb;
