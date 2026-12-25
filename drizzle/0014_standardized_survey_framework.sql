-- Additive foundation for versioned, standardized activity surveys.
-- This migration intentionally does not alter legacy surveys, questions, responses,
-- answers, dashboard calculations, or public survey behavior.

create table if not exists public.survey_templates (
  id uuid primary key default gen_random_uuid(),
  template_key text not null unique,
  title text not null,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.survey_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.survey_templates(id) on delete restrict,
  version integer not null check (version > 0),
  status text not null default 'draft' check (status in ('draft','published','retired')),
  effective_from timestamptz,
  created_at timestamptz not null default now(),
  unique(template_id, version)
);

create table if not exists public.survey_canonical_metrics (
  id uuid primary key default gen_random_uuid(),
  metric_key text not null unique,
  title text not null,
  description text,
  metric_group text not null check (metric_group in ('core','learning_outcome','activity_specific')),
  scale_min numeric not null default 1,
  scale_max numeric not null default 5,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (scale_max > scale_min)
);

create table if not exists public.survey_template_questions (
  id uuid primary key default gen_random_uuid(),
  template_version_id uuid not null references public.survey_template_versions(id) on delete restrict,
  metric_id uuid references public.survey_canonical_metrics(id) on delete restrict,
  section_key text not null,
  question_text text not null,
  question_type text not null check (question_type in ('rating','text','single_choice','multi_choice')),
  required boolean not null default true,
  order_index integer not null default 0,
  options jsonb not null default '[]'::jsonb,
  scale_min numeric,
  scale_max numeric,
  created_at timestamptz not null default now(),
  check (
    (question_type = 'rating' and scale_min is not null and scale_max is not null and scale_max > scale_min)
    or question_type <> 'rating'
  )
);

-- A legacy question can be mapped to a canonical metric only after semantic review.
-- mapping_status='proposed' is excluded from all analytics by design.
create table if not exists public.survey_question_metric_mappings (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.survey_questions(id) on delete restrict,
  metric_id uuid not null references public.survey_canonical_metrics(id) on delete restrict,
  mapping_status text not null default 'proposed'
    check (mapping_status in ('proposed','approved','rejected')),
  mapping_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(question_id, metric_id),
  check (
    (mapping_status = 'approved' and reviewed_at is not null)
    or mapping_status <> 'approved'
  )
);

create index if not exists survey_template_versions_template_idx
  on public.survey_template_versions(template_id, version desc);
create index if not exists survey_template_questions_version_order_idx
  on public.survey_template_questions(template_version_id, order_index);
create index if not exists survey_question_metric_mappings_metric_idx
  on public.survey_question_metric_mappings(metric_id, mapping_status);

alter table public.survey_templates enable row level security;
alter table public.survey_template_versions enable row level security;
alter table public.survey_canonical_metrics enable row level security;
alter table public.survey_template_questions enable row level security;
alter table public.survey_question_metric_mappings enable row level security;

-- Keep this first schema release admin-only. Public survey rendering is not wired
-- to templates until a separate reviewed application change is deployed.
create policy survey_templates_admin_select on public.survey_templates
  for select to authenticated using (public.is_central_admin());
create policy survey_templates_admin_insert on public.survey_templates
  for insert to authenticated with check (public.is_central_admin());
create policy survey_templates_admin_update on public.survey_templates
  for update to authenticated using (public.is_central_admin()) with check (public.is_central_admin());

create policy survey_template_versions_admin_select on public.survey_template_versions
  for select to authenticated using (public.is_central_admin());
create policy survey_template_versions_admin_insert on public.survey_template_versions
  for insert to authenticated with check (public.is_central_admin());
create policy survey_template_versions_admin_update on public.survey_template_versions
  for update to authenticated using (public.is_central_admin()) with check (public.is_central_admin());

create policy survey_canonical_metrics_admin_select on public.survey_canonical_metrics
  for select to authenticated using (public.is_central_admin());
create policy survey_canonical_metrics_admin_insert on public.survey_canonical_metrics
  for insert to authenticated with check (public.is_central_admin());
create policy survey_canonical_metrics_admin_update on public.survey_canonical_metrics
  for update to authenticated using (public.is_central_admin()) with check (public.is_central_admin());

create policy survey_template_questions_admin_select on public.survey_template_questions
  for select to authenticated using (public.is_central_admin());
create policy survey_template_questions_admin_insert on public.survey_template_questions
  for insert to authenticated with check (public.is_central_admin());
create policy survey_template_questions_admin_update on public.survey_template_questions
  for update to authenticated using (public.is_central_admin()) with check (public.is_central_admin());

create policy survey_question_metric_mappings_admin_select on public.survey_question_metric_mappings
  for select to authenticated using (public.is_central_admin());
create policy survey_question_metric_mappings_admin_insert on public.survey_question_metric_mappings
  for insert to authenticated with check (public.is_central_admin());
create policy survey_question_metric_mappings_admin_update on public.survey_question_metric_mappings
  for update to authenticated using (public.is_central_admin()) with check (public.is_central_admin());

insert into public.survey_canonical_metrics (metric_key, title, description, metric_group)
values
  ('organization_facilities', 'สถานที่และสิ่งอำนวยความสะดวก', 'ความเหมาะสม ความพร้อม และความสะดวกของสถานที่', 'core'),
  ('organization_management', 'การบริหารจัดการกิจกรรม', 'กำหนดการ ระยะเวลา การประสานงาน และการอำนวยความสะดวก', 'core'),
  ('content_quality', 'คุณภาพเนื้อหา', 'ความเหมาะสม ความครบถ้วน และความน่าสนใจของเนื้อหา', 'core'),
  ('speaker_delivery', 'การถ่ายทอดความรู้', 'ความชัดเจน ความเชี่ยวชาญ และการตอบข้อซักถามของวิทยากร', 'core'),
  ('activity_engagement', 'กิจกรรมและการมีส่วนร่วม', 'ความเหมาะสมของกิจกรรม การฝึกปฏิบัติ และการแลกเปลี่ยนเรียนรู้', 'core'),
  ('knowledge_application', 'ประโยชน์และการนำไปใช้', 'การประยุกต์ใช้และถ่ายทอดความรู้ที่ได้รับ', 'core'),
  ('overall_satisfaction', 'ความพึงพอใจโดยรวม', 'ความพึงพอใจภาพรวมต่อกิจกรรม', 'core'),
  ('knowledge_gain_pre', 'ความรู้ก่อนเข้าร่วมกิจกรรม', 'คะแนนประเมินความรู้ก่อนกิจกรรม ไม่รวมกับคะแนนความพึงพอใจ', 'learning_outcome'),
  ('knowledge_gain_post', 'ความรู้หลังเข้าร่วมกิจกรรม', 'คะแนนประเมินความรู้หลังกิจกรรม ไม่รวมกับคะแนนความพึงพอใจ', 'learning_outcome'),
  ('inspiration_continuity', 'แรงบันดาลใจและความต่อเนื่อง', 'ความสนใจต่อยอดหรือเข้าร่วมกิจกรรมในอนาคต', 'learning_outcome')
on conflict (metric_key) do nothing;

comment on table public.survey_question_metric_mappings is
  'Semantic mapping from legacy survey questions to canonical metrics. Only approved mappings may be used in cross-survey analytics.';
comment on table public.survey_template_versions is
  'Immutable survey template versions; published versions should not be edited in place.';
