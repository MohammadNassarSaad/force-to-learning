-- Force_to_learning: Add is_heading column, composite section/heading indexes,
-- and backfill existing segment rows for forward- propagated section_title & is_heading.

alter table public.segments
  add column if not exists is_heading boolean not null default false;

create index if not exists idx_segments_doc_section
  on public.segments(document_id, section_title, order_index);

create index if not exists idx_segments_doc_heading
  on public.segments(document_id, is_heading, order_index);

-- 1. Forward-fill section_title across consecutive segments within each document
--    where only the first segment of a section carried section_title.
with ordered_sections as (
  select
    id,
    document_id,
    order_index,
    section_title,
    max(case when section_title is not null and btrim(section_title) <> '' then order_index else null end)
      over (partition by document_id order by order_index rows between unbounded preceding and current row) as last_sec_order
  from public.segments
),
resolved_sections as (
  select
    os.id,
    s_src.section_title as filled_section_title
  from ordered_sections os
  join public.segments s_src
    on s_src.document_id = os.document_id
   and s_src.order_index = os.last_sec_order
  where (os.section_title is null or btrim(os.section_title) = '')
    and s_src.section_title is not null
    and btrim(s_src.section_title) <> ''
)
update public.segments s
set section_title = rs.filled_section_title
from resolved_sections rs
where s.id = rs.id;

-- 2. Backfill is_heading on all existing segments using the exact heading detection rules:
--    - Markdown heading (# .. ####), OR
--    - Single-line text <= 90 chars that does not end with sentence punctuation (. ? ! … " ' ” ’)
update public.segments
set is_heading = (
  btrim(en_text) <> ''
  and (
    btrim(en_text) ~ '^#{1,4}\s+.+$'
    or (
      position(chr(10) in btrim(en_text)) = 0
      and char_length(btrim(en_text)) <= 90
      and btrim(en_text) !~ '[.?!…"''”’:]$'
    )
  )
);
