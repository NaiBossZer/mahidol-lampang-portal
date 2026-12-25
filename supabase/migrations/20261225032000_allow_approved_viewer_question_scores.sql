-- Allow approved Dashboard Viewers to read aggregate-only scores for published activities.
-- Raw survey responses and respondent identifiers remain inaccessible.
create or replace function public.get_public_activity_survey_details(target_activity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $function$
  with jwt_metadata as (
    select auth.jwt() -> 'app_metadata' as metadata
  ),
  eligible as (
    select a.id as activity_id
    from public.activities a
    cross join jwt_metadata m
    where a.id = target_activity_id
      and a.status = 'published'
      and (
        coalesce((m.metadata ->> 'is_admin')::boolean, false) = true
        or m.metadata ->> 'role' in ('ADMIN', 'SUPER_ADMIN', 'CONTENT_ADMIN', 'OPERATIONS_ADMIN', 'FACILITY_ADMIN')
        or exists (
          select 1
          from public.dashboard_viewer_access_requests v
          where v.user_id = auth.uid()
            and v.status = 'approved'
        )
      )
  ),
  scoped_surveys as (
    select s.id as survey_id
    from eligible e
    join public.activity_occurrences o on o.activity_id = e.activity_id
    join public.occurrence_surveys s on s.occurrence_id = o.id
  ),
  question_stats as (
    select q.id as question_id, q.section_key, q.order_index, q.question_text,
      count(sa.id)::int as answered_scores,
      avg(sa.answer_number)::numeric(10,3) as average_score
    from eligible e
    join public.survey_responses r on r.activity_id = e.activity_id
    join scoped_surveys ss on ss.survey_id = r.survey_id
    join public.survey_answers sa on sa.response_id = r.id
    join public.survey_questions q on q.id = sa.question_id and q.survey_id = r.survey_id
    where q.question_type = 'rating'
      and q.active = true
      and sa.answer_number between coalesce(q.scale_min, 1) and coalesce(q.scale_max, 5)
    group by q.id, q.section_key, q.order_index, q.question_text
  ),
  channel_values as (
    select distinct r.id as response_id,
      case
        when upper(trim(channel)) like '%FACEBOOK%' or trim(channel) = 'เฟซบุ๊ก' then 'FACEBOOK'
        when upper(trim(channel)) like '%LINE%' or trim(channel) = 'ไลน์' then 'LINE'
        when upper(trim(channel)) like '%WEBSITE%' or trim(channel) in ('เว็บไซต์', 'เว็บไซด์') then 'WEBSITE'
        else 'อื่นๆ'
      end as channel_key
    from eligible e
    join public.survey_responses r on r.activity_id = e.activity_id
    join scoped_surveys ss on ss.survey_id = r.survey_id
    cross join lateral regexp_split_to_table(coalesce(r.channels, ''), '\s*,\s*') as channel
    where trim(channel) <> '' and trim(channel) <> '-'
  ),
  channel_stats as (
    select channel_key, count(*)::int as selections
    from channel_values
    group by channel_key
  )
  select jsonb_build_object(
    'questionScores', coalesce((
      select jsonb_agg(jsonb_build_object(
        'questionId', question_id,
        'sectionKey', section_key,
        'orderIndex', order_index,
        'label', question_text,
        'answeredScores', answered_scores,
        'averageScore', average_score
      ) order by average_score desc, order_index asc)
      from question_stats
    ), '[]'::jsonb),
    'channelDistribution', coalesce((
      select jsonb_agg(jsonb_build_object('label', channel_key, 'count', selections)
        order by case channel_key when 'FACEBOOK' then 1 when 'LINE' then 2 when 'WEBSITE' then 3 else 4 end)
      from channel_stats
    ), '[]'::jsonb)
  )
  where exists (select 1 from eligible);
$function$;

revoke all on function public.get_public_activity_survey_details(uuid) from public, anon, authenticated;
grant execute on function public.get_public_activity_survey_details(uuid) to authenticated;
