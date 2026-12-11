-- Fix Mastering API Architecture section_title hierarchy and subheading/bullet classification.
-- 1. Unify section_title so Foreword (1..32) and Preface (33+) are single collapsible top-level sections.
-- 2. Mark question subheadings (#34, #40) as H2 (## ...) and persona subheadings (#57, #62, #69) as H3 (### ...).
-- 3. Prefix unpunctuated bullet items under "What You Will Learn" with "- " so they are body text (is_heading = false).

with target_doc as (
  select id
  from public.documents
  where slug = 'mastering-api-architecture'
    and deleted_at is null
  limit 1
)
update public.segments s
set
  section_title = case
    when s.order_index between 1 and 32 then 'Foreword'
    when s.order_index >= 33 then 'Preface'
    else s.section_title
  end,
  en_text = case
    when s.order_index in (34, 40) and btrim(s.en_text) !~ '^#{1,4}\s+'
      then '## ' || btrim(s.en_text)
    when s.order_index in (57, 62, 69) and btrim(s.en_text) !~ '^#{1,4}\s+'
      then '### ' || btrim(s.en_text)
    when s.order_index in (77, 78, 83, 85, 86, 87, 88) and btrim(s.en_text) !~ '^([-*•]|\d+[.)])\s+'
      then '- ' || btrim(s.en_text)
    else s.en_text
  end
from target_doc td
where s.document_id = td.id
  and s.deleted_at is null;

with target_doc as (
  select id
  from public.documents
  where slug = 'mastering-api-architecture'
    and deleted_at is null
  limit 1
)
update public.segments s
set is_heading = (
  btrim(s.en_text) <> ''
  and (
    btrim(s.en_text) ~ '^#{1,4}\s+.+$'
    or (
      position(chr(10) in btrim(s.en_text)) = 0
      and char_length(btrim(s.en_text)) <= 90
      and btrim(s.en_text) !~ '^([-*•]|\d+[.)])\s+'
      and btrim(s.en_text) !~ '[.?!…"''”’:]$'
    )
  )
)
from target_doc td
where s.document_id = td.id
  and s.deleted_at is null;

update public.documents
set updated_at = now()
where slug = 'mastering-api-architecture'
  and deleted_at is null;
