-- Public Activity Viewer: publish aggregate survey scores only.
-- Individual answers, free-text feedback, respondent attributes and identifiers are never returned.
BEGIN;

CREATE OR REPLACE FUNCTION public.get_public_activity_survey_summary(p_activity_ids uuid[])
RETURNS TABLE (
  activity_id uuid,
  response_count integer,
  average_score numeric,
  section_scores jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH rating_answers AS (
    SELECT
      response.activity_id,
      response.id AS response_id,
      COALESCE(NULLIF(question.section_key, ''), 'general') AS section_key,
      answer.answer_number::numeric AS score
    FROM public.survey_responses AS response
    INNER JOIN public.activities AS activity
      ON activity.id = response.activity_id
     AND activity.status = 'published'
    INNER JOIN public.survey_answers AS answer
      ON answer.response_id = response.id
     AND answer.answer_number IS NOT NULL
    INNER JOIN public.survey_questions AS question
      ON question.id = answer.question_id
     AND question.survey_id = response.survey_id
     AND question.active IS TRUE
     AND question.question_type = 'rating'
    WHERE response.activity_id = ANY(COALESCE(p_activity_ids, ARRAY[]::uuid[]))
      AND answer.answer_number BETWEEN COALESCE(question.scale_min, 1)
                                   AND COALESCE(question.scale_max, 5)
  ),
  response_scores AS (
    SELECT activity_id, response_id, AVG(score) AS response_average
    FROM rating_answers
    GROUP BY activity_id, response_id
  ),
  activity_scores AS (
    SELECT
      activity_id,
      COUNT(*)::integer AS response_count,
      ROUND(AVG(response_average), 2) AS average_score
    FROM response_scores
    GROUP BY activity_id
    HAVING COUNT(*) >= 5
  ),
  section_response_scores AS (
    SELECT
      activity_id,
      section_key,
      response_id,
      AVG(score) AS response_average
    FROM rating_answers
    GROUP BY activity_id, section_key, response_id
  ),
  section_aggregates AS (
    SELECT
      activity_id,
      section_key,
      COUNT(*)::integer AS response_count,
      ROUND(AVG(response_average), 2) AS average_score
    FROM section_response_scores
    GROUP BY activity_id, section_key
    HAVING COUNT(*) >= 5
  ),
  section_json AS (
    SELECT
      activity_id,
      JSONB_AGG(
        JSONB_BUILD_OBJECT(
          'section_key', section_key,
          'response_count', response_count,
          'average_score', average_score
        )
        ORDER BY section_key
      ) AS section_scores
    FROM section_aggregates
    GROUP BY activity_id
  )
  SELECT
    scores.activity_id,
    scores.response_count,
    scores.average_score,
    COALESCE(sections.section_scores, '[]'::jsonb) AS section_scores
  FROM activity_scores AS scores
  LEFT JOIN section_json AS sections USING (activity_id)
  INNER JOIN public.activities AS activity
    ON activity.id = scores.activity_id
   AND activity.status = 'published';
$function$;

-- This RPC intentionally exposes aggregates only; it never returns respondent-level data.
REVOKE ALL ON FUNCTION public.get_public_activity_survey_summary(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_activity_survey_summary(uuid[]) TO anon, authenticated;

COMMIT;
