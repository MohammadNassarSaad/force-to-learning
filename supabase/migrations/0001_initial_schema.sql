-- Force_to_learning: Initial PostgreSQL Schema, Indexes, Triggers & RLS Policies
-- Matches docs/ARCHITECTURE.md and packages/shared/src/db/pg.ts

create extension if not exists "pgcrypto";

-- Helper function: automatically refresh updated_at on row modification
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Helper function: check if current JWT belongs to an admin user
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- ============================================================================
-- 1. folders
-- ============================================================================
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  is_public boolean not null default true,
  slug text not null unique,
  title text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger trg_folders_updated_at
  before update on public.folders
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 2. documents
-- ============================================================================
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references public.folders(id) on delete cascade,
  slug text not null,
  title text not null,
  doc_type text not null check (doc_type in ('article', 'book')),
  source text,
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_documents_folder
  on public.documents(folder_id, order_index);

create unique index if not exists uq_documents_folder_slug
  on public.documents(folder_id, slug);

create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. segments
-- ============================================================================
create table if not exists public.segments (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  order_index integer not null check (order_index >= 1),
  section_title text,
  en_text text not null,
  ar_translation text not null,
  ar_explanation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_segments_doc_order
  on public.segments(document_id, order_index);

create trigger trg_segments_updated_at
  before update on public.segments
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. highlights
-- ============================================================================
create table if not exists public.highlights (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  segment_id uuid not null references public.segments(id) on delete cascade,
  selected_text text not null,
  start_offset integer not null check (start_offset >= 0),
  end_offset integer not null check (end_offset > start_offset),
  color text not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_highlights_segment
  on public.highlights(segment_id);

create index if not exists idx_highlights_user
  on public.highlights(user_id, updated_at);

create trigger trg_highlights_updated_at
  before update on public.highlights
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. study_items
-- ============================================================================
create table if not exists public.study_items (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid not null references public.folders(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  segment_id uuid references public.segments(id) on delete set null,
  kind text not null,
  trigger_text text not null,
  context_text text,
  content text,
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'failed')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_study_items_folder_kind_status
  on public.study_items(folder_id, kind, status);

create index if not exists idx_study_items_user_updated
  on public.study_items(user_id, updated_at);

create trigger trg_study_items_updated_at
  before update on public.study_items
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.folders enable row level security;
alter table public.documents enable row level security;
alter table public.segments enable row level security;
alter table public.highlights enable row level security;
alter table public.study_items enable row level security;

-- folders: authenticated users can read public or owned folders; admin/owner can write
create policy "folders_select" on public.folders
  for select to authenticated
  using (is_public = true or owner_id = auth.uid() or public.is_admin());

create policy "folders_insert" on public.folders
  for insert to authenticated
  with check (public.is_admin() or owner_id = auth.uid());

create policy "folders_update" on public.folders
  for update to authenticated
  using (public.is_admin() or owner_id = auth.uid())
  with check (public.is_admin() or owner_id = auth.uid());

create policy "folders_delete" on public.folders
  for delete to authenticated
  using (public.is_admin() or owner_id = auth.uid());

-- documents: readable if parent folder is readable; writable by admin or folder owner
create policy "documents_select" on public.documents
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.folders f
      where f.id = documents.folder_id
        and (f.is_public = true or f.owner_id = auth.uid())
    )
  );

create policy "documents_write" on public.documents
  for all to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.folders f
      where f.id = documents.folder_id and f.owner_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.folders f
      where f.id = documents.folder_id and f.owner_id = auth.uid()
    )
  );

-- segments: readable if parent document's folder is readable; writable by admin or folder owner
create policy "segments_select" on public.segments
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.documents d
      join public.folders f on f.id = d.folder_id
      where d.id = segments.document_id
        and (f.is_public = true or f.owner_id = auth.uid())
    )
  );

create policy "segments_write" on public.segments
  for all to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.documents d
      join public.folders f on f.id = d.folder_id
      where d.id = segments.document_id and f.owner_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.documents d
      join public.folders f on f.id = d.folder_id
      where d.id = segments.document_id and f.owner_id = auth.uid()
    )
  );

-- highlights: strictly per-user
create policy "highlights_user_all" on public.highlights
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- study_items: users manage their own; admins can also read/update for AI enrichment
create policy "study_items_user_all" on public.study_items
  for all to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
