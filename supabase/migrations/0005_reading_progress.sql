-- Force_to_learning: Syncable per-user reading_progress & bookmarks across devices (Mobile <-> Desktop Web)

create table if not exists public.reading_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  last_segment_id uuid references public.segments(id) on delete set null,
  last_segment_index integer not null default 0,
  scroll_offset double precision not null default 0,
  progress_percent integer not null default 0,
  furthest_segment_id uuid references public.segments(id) on delete set null,
  furthest_segment_index integer not null default 0,
  furthest_scroll_offset double precision not null default 0,
  max_progress_percent integer not null default 0,
  bookmark_segment_id uuid references public.segments(id) on delete set null,
  bookmark_segment_index integer,
  updated_at timestamptz not null default now(),
  primary key (user_id, document_id)
);

create index if not exists idx_reading_progress_user_updated
  on public.reading_progress(user_id, updated_at);

drop trigger if exists trg_reading_progress_updated_at on public.reading_progress;
create trigger trg_reading_progress_updated_at
  before update on public.reading_progress
  for each row execute function public.set_updated_at();

alter table public.reading_progress enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reading_progress' and policyname = 'reading_progress_owner_all'
  ) then
    create policy "reading_progress_owner_all"
      on public.reading_progress for all
      to authenticated
      using (user_id = auth.uid())
      with check (user_id = auth.uid());
  end if;
end $$;
