-- Regression tests for the Central Admin AAL2 migration.
-- Run with: supabase test db (after applying local migrations).
BEGIN;

DO $test$
DECLARE
  missing_rls integer;
  missing_policy integer;
  missing_aal2_policy integer;
  has_storage_policy boolean;
BEGIN
  -- AAL1 Central Admin must fail the gate.
  PERFORM set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"SUPER_ADMIN"},"aal":"aal1"}',
    true
  );
  IF private.central_admin_aal2_gate() IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'AAL1 Central Admin unexpectedly passed the AAL2 gate';
  END IF;

  -- AAL2 Central Admin must pass.
  PERFORM set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","app_metadata":{"role":"SUPER_ADMIN"},"aal":"aal2"}',
    true
  );
  IF private.central_admin_aal2_gate() IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'AAL2 Central Admin unexpectedly failed the AAL2 gate';
  END IF;

  -- Ordinary authenticated staff remain unaffected by the Central Admin gate.
  PERFORM set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","app_metadata":{},"aal":"aal1"}',
    true
  );
  IF private.central_admin_aal2_gate() IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Ordinary authenticated user was incorrectly blocked';
  END IF;

  SELECT count(*) INTO missing_rls
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p')
    AND NOT c.relrowsecurity;
  IF missing_rls <> 0 THEN
    RAISE EXCEPTION 'Found % public tables without RLS', missing_rls;
  END IF;

  SELECT count(*) INTO missing_policy
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p')
    AND c.relrowsecurity
    AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid);
  IF missing_policy <> 0 THEN
    RAISE EXCEPTION 'Found % public tables with RLS but no policies', missing_policy;
  END IF;

  SELECT count(*) INTO missing_aal2_policy
  FROM unnest(ARRAY[
    'activities','activity_learning_centers','activity_media','activity_occurrences',
    'activity_organizers','activity_outcomes','activity_photos',
    'activity_registration_settings','activity_registrations','admin_notifications',
    'ai_agents','ai_approvals','ai_executions','ai_tools','audit_logs',
    'footer_settings','home_sections','learning_centers','lifecycle_events',
    'navigation_items','occurrence_surveys','organizations','partners',
    'portal_media_assets','report_definitions','services','staff_profiles',
    'survey_answers','survey_questions','survey_responses','survey_test_responses'
  ]) AS expected(table_name)
  WHERE NOT EXISTS (
    SELECT 1
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = expected.table_name
      AND p.polname = 'central_admin_aal2_required'
      AND p.polpermissive = false
  );
  IF missing_aal2_policy <> 0 THEN
    RAISE EXCEPTION 'Missing restrictive AAL2 policies on % Central Admin tables', missing_aal2_policy;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
      AND p.polname = 'central_admin_aal2_required'
      AND p.polpermissive = false
  ) INTO has_storage_policy;
  IF NOT has_storage_policy THEN
    RAISE EXCEPTION 'Missing restrictive AAL2 policy on storage.objects';
  END IF;

  IF has_function_privilege('anon', 'public.claim_notification_jobs(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon can execute claim_notification_jobs';
  END IF;
  IF has_function_privilege('anon', 'public.admin_delete_activity(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon can execute admin_delete_activity';
  END IF;
  IF has_function_privilege('anon', 'public.set_central_admin_role(uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon can execute set_central_admin_role';
  END IF;
  IF has_function_privilege('anon', 'public.audit_survey_question_change()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon can directly execute a trigger-only function';
  END IF;
END;
$test$;

ROLLBACK;
