-- Seed Standard Activity Evaluation Survey v1.0.
-- Safe/idempotent: inserts only template metadata and questions; legacy data is untouched.
-- This template is not yet connected to public survey publishing.

with template_row as (
  insert into public.survey_templates (template_key, title, description, active)
  values (
    'social-engagement-standard',
    'แบบประเมินมาตรฐานกิจกรรมเพื่อสังคม v1.0',
    'แบบประเมินกลางสำหรับกิจกรรมพันธกิจเพื่อสังคม ใช้มาตรวัด 5 ระดับ และแยกข้อเสนอแนะปลายเปิด',
    true
  )
  on conflict (template_key) do update
    set title = excluded.title,
        description = excluded.description,
        updated_at = now()
  returning id
),
template_ref as (
  select id from template_row
  union all
  select id from public.survey_templates
  where template_key = 'social-engagement-standard'
  limit 1
),
version_row as (
  insert into public.survey_template_versions (template_id, version, status)
  select id, 1, 'draft' from template_ref
  on conflict (template_id, version) do update
    set status = 'draft'
  returning id
),
version_ref as (
  select id from version_row
  union all
  select v.id
  from public.survey_template_versions v
  join template_ref t on t.id = v.template_id
  where v.version = 1
  limit 1
),
question_seed(section_key, question_text, question_type, required, order_index, metric_key, scale_min, scale_max) as (
  values
    ('การจัดกิจกรรม', 'สถานที่และสิ่งอำนวยความสะดวกมีความเหมาะสมและเพียงพอต่อการเข้าร่วมกิจกรรม', 'rating', true, 1, 'organization_facilities', 1::numeric, 5::numeric),
    ('การจัดกิจกรรม', 'การจัดกิจกรรมและการบริหารเวลาเป็นไปตามกำหนดการอย่างเหมาะสม', 'rating', true, 2, 'organization_management', 1::numeric, 5::numeric),
    ('การเรียนรู้และการมีส่วนร่วม', 'เนื้อหาและสาระของกิจกรรมมีความเหมาะสม ชัดเจน และตรงกับวัตถุประสงค์', 'rating', true, 3, 'content_quality', 1::numeric, 5::numeric),
    ('การเรียนรู้และการมีส่วนร่วม', 'วิทยากรหรือผู้ดำเนินกิจกรรมสามารถถ่ายทอดความรู้และอธิบายได้เข้าใจง่าย', 'rating', true, 4, 'speaker_delivery', 1::numeric, 5::numeric),
    ('การเรียนรู้และการมีส่วนร่วม', 'กิจกรรมเปิดโอกาสให้ผู้เข้าร่วมมีส่วนร่วมและได้เรียนรู้จากการลงมือปฏิบัติ', 'rating', true, 5, 'activity_engagement', 1::numeric, 5::numeric),
    ('ผลลัพธ์ที่ได้รับ', 'ความรู้หรือประสบการณ์ที่ได้รับสามารถนำไปประยุกต์ใช้ให้เกิดประโยชน์ได้', 'rating', true, 6, 'knowledge_application', 1::numeric, 5::numeric),
    ('ผลลัพธ์ที่ได้รับ', 'โดยภาพรวม ท่านพึงพอใจต่อการเข้าร่วมกิจกรรมครั้งนี้', 'rating', true, 7, 'overall_satisfaction', 1::numeric, 5::numeric),
    ('ข้อเสนอแนะ', 'ข้อเสนอแนะหรือความคิดเห็นเพิ่มเติมเพื่อพัฒนาการจัดกิจกรรมครั้งต่อไป', 'text', false, 8, null, null::numeric, null::numeric)
)
insert into public.survey_template_questions (
  template_version_id, metric_id, section_key, question_text,
  question_type, required, order_index, options, scale_min, scale_max
)
select
  v.id,
  m.id,
  q.section_key,
  q.question_text,
  q.question_type,
  q.required,
  q.order_index,
  case when q.question_type = 'rating' then
    '[{"value":1,"label":"น้อยที่สุด"},{"value":2,"label":"น้อย"},{"value":3,"label":"ปานกลาง"},{"value":4,"label":"มาก"},{"value":5,"label":"มากที่สุด"}]'::jsonb
  else '[]'::jsonb end,
  q.scale_min,
  q.scale_max
from version_ref v
cross join question_seed q
left join public.survey_canonical_metrics m on m.metric_key = q.metric_key
where not exists (
  select 1
  from public.survey_template_questions existing
  where existing.template_version_id = v.id
    and existing.order_index = q.order_index
);

comment on table public.survey_template_questions is
  'Questions are version-scoped. Standard Activity Evaluation Survey v1.0 is seeded as draft for review.';
