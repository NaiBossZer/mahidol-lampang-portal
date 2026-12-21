create or replace function public.get_public_activity_survey_summary(target_activity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with eligible as (
    select a.id as activity_id
    from public.activities a
    where a.id = target_activity_id
      and a.status = 'published'
  ),
  scoped_surveys as (
    select s.id as survey_id
    from eligible e
    join public.activity_occurrences o on o.activity_id = e.activity_id
    join public.occurrence_surveys s on s.occurrence_id = o.id
  ),
  response_stats as (
    select count(distinct r.id)::int as respondents
    from eligible e
    join public.survey_responses r on r.activity_id = e.activity_id
    join scoped_surveys ss on ss.survey_id = r.survey_id
  ),
  score_stats as (
    select count(*)::int as answered_scores, avg(sa.answer_number)::numeric(10,3) as average_score
    from eligible e
    join public.survey_responses r on r.activity_id = e.activity_id
    join scoped_surveys ss on ss.survey_id = r.survey_id
    join public.survey_answers sa on sa.response_id = r.id
    join public.survey_questions q on q.id = sa.question_id and q.survey_id = r.survey_id
    where q.question_type = 'rating'
      and q.active = true
      and sa.answer_number between coalesce(q.scale_min, 1) and coalesce(q.scale_max, 5)
  ),
  section_stats as (
    select q.section_key,
      count(distinct q.id)::int as question_count,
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
    group by q.section_key
  )
  select jsonb_build_object(
    'respondents', coalesce((select respondents from response_stats), 0),
    'answeredScores', coalesce((select answered_scores from score_stats), 0),
    'averageScore', (select average_score from score_stats),
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'sectionKey', section_key,
        'questionCount', question_count,
        'answeredScores', answered_scores,
        'averageScore', average_score
      ) order by section_key)
      from section_stats
    ), '[]'::jsonb)
  )
  where exists (select 1 from eligible);
$$;

revoke all on function public.get_public_activity_survey_summary(uuid) from public;
grant execute on function public.get_public_activity_survey_summary(uuid) to anon, authenticated;
