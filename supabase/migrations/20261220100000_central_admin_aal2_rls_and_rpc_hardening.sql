-- Enforce Central Admin AAL2 at the database boundary.
-- This migration is intentionally scoped to Central Admin sessions. It does not
-- require AAL2 from public visitors or ordinary authenticated staff accounts.
BEGIN;

CREATE OR REPLACE FUNCTION private.central_admin_aal2_gate()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    COALESCE((SELECT auth.jwt() -> 'app_metadata' ->> 'role'), '') NOT IN (
      'SUPER_ADMIN',
      'CONTENT_ADMIN',
      'OPERATIONS_ADMIN',
      'FACILITY_ADMIN'
    )
    OR COALESCE((SELECT auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$function$;

REVOKE ALL ON FUNCTION private.central_admin_aal2_gate() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.central_admin_aal2_gate() TO authenticated;

-- Restrictive policies combine with existing permissive policies using AND.
-- This prevents a parallel/legacy permissive policy from bypassing the AAL2
-- requirement while preserving existing row ownership and public submission rules.
DO $migration$
DECLARE
  target_table text;
  portal_admin_tables text[] := ARRAY[
    'activities',
    'activity_learning_centers',
    'activity_media',
    'activity_occurrences',
    'activity_organizers',
    'activity_outcomes',
    'activity_photos',
    'activity_registration_settings',
    'activity_registrations',
    'admin_notifications',
    'ai_agents',
    'ai_approvals',
    'ai_executions',
    'ai_tools',
    'audit_logs',
    'footer_settings',
    'home_sections',
    'learning_centers',
    'lifecycle_events',
    'navigation_items',
    'occurrence_surveys',
    'organizations',
    'partners',
    'portal_media_assets',
    'report_definitions',
    'services',
    'staff_profiles',
    'survey_answers',
    'survey_questions',
    'survey_responses',
    'survey_test_responses'
  ];
BEGIN
  FOREACH target_table IN ARRAY portal_admin_tables LOOP
    IF to_regclass(format('public.%I', target_table)) IS NOT NULL THEN
      EXECUTE format(
        'DROP POLICY IF EXISTS central_admin_aal2_required ON public.%I',
        target_table
      );
      EXECUTE format(
        'CREATE POLICY central_admin_aal2_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.central_admin_aal2_gate()) WITH CHECK (private.central_admin_aal2_gate())',
        target_table
      );
    END IF;
  END LOOP;
END;
$migration$;

-- Storage has its own RLS surface. Public reads remain public where the bucket
-- is configured public; authenticated Central Admin writes require AAL2.
DROP POLICY IF EXISTS central_admin_aal2_required ON storage.objects;
CREATE POLICY central_admin_aal2_required
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (
    bucket_id NOT IN ('activity-images', 'activity-media', 'portal-media', 'cctv-snapshots', 'electricity-source-docs')
    OR private.central_admin_aal2_gate()
  )
  WITH CHECK (
    bucket_id NOT IN ('activity-images', 'activity-media', 'portal-media', 'cctv-snapshots', 'electricity-source-docs')
    OR private.central_admin_aal2_gate()
  );

-- High-impact Central Admin SECURITY DEFINER RPCs must independently enforce
-- AAL2 because SECURITY DEFINER code bypasses table RLS.
CREATE OR REPLACE FUNCTION public.admin_delete_activity(p_activity_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  storage_paths text[];
  activity_exists boolean;
BEGIN
  IF NOT private.central_admin_aal2_gate() THEN
    RAISE EXCEPTION 'MFA_REQUIRED';
  END IF;
  IF COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') NOT IN ('SUPER_ADMIN', 'OPERATIONS_ADMIN') THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT EXISTS(SELECT 1 FROM public.activities WHERE id = p_activity_id)
    INTO activity_exists;
  IF NOT activity_exists THEN
    RAISE EXCEPTION 'ACTIVITY_NOT_FOUND';
  END IF;

  SELECT COALESCE(array_agg(storage_path) FILTER (WHERE storage_path IS NOT NULL AND btrim(storage_path) <> ''), ARRAY[]::text[])
    INTO storage_paths
  FROM public.activity_media
  WHERE activity_id = p_activity_id;

  DELETE FROM public.activity_media WHERE activity_id = p_activity_id;
  DELETE FROM public.activity_learning_centers WHERE activity_id = p_activity_id;
  DELETE FROM public.activity_organizers WHERE activity_id = p_activity_id;
  DELETE FROM public.survey_responses
    WHERE activity_id = p_activity_id
       OR occurrence_id IN (SELECT id FROM public.activity_occurrences WHERE activity_id = p_activity_id);
  DELETE FROM public.survey_questions
    WHERE survey_id IN (
      SELECT id FROM public.occurrence_surveys
      WHERE occurrence_id IN (SELECT id FROM public.activity_occurrences WHERE activity_id = p_activity_id)
    );
  DELETE FROM public.occurrence_surveys
    WHERE occurrence_id IN (SELECT id FROM public.activity_occurrences WHERE activity_id = p_activity_id);
  DELETE FROM public.activity_occurrences WHERE activity_id = p_activity_id;
  DELETE FROM public.activities WHERE id = p_activity_id;

  RETURN jsonb_build_object('deleted', true, 'activity_id', p_activity_id, 'storage_paths', to_jsonb(storage_paths));
END;
$function$;

CREATE OR REPLACE FUNCTION public.list_central_admin_users()
RETURNS TABLE (
  user_id uuid,
  email text,
  full_name text,
  "position" text,
  department text,
  role text,
  active boolean,
  central_role text,
  profile_central_role text,
  personnel_id text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  actor_role text := auth.jwt() -> 'app_metadata' ->> 'role';
BEGIN
  IF NOT private.central_admin_aal2_gate() THEN
    RAISE EXCEPTION 'MFA_REQUIRED';
  END IF;
  IF actor_role NOT IN ('SUPER_ADMIN', 'CONTENT_ADMIN', 'OPERATIONS_ADMIN', 'FACILITY_ADMIN') THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::text,
    COALESCE(NULLIF(sp.full_name, ''), NULLIF(u.raw_user_meta_data ->> 'full_name', ''), u.email)::text,
    sp.position,
    sp.department,
    sp.role,
    COALESCE(sp.active, true),
    (u.raw_app_meta_data ->> 'role')::text,
    sp.central_role,
    sp.personnel_id,
    u.created_at,
    u.updated_at
  FROM auth.users u
  LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
  WHERE u.deleted_at IS NULL
  ORDER BY full_name ASC;
END;
$function$;

-- Role changes are restricted to an AAL2 SUPER_ADMIN session.
CREATE OR REPLACE FUNCTION public.set_central_admin_role(target_user_id uuid, new_role text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  actor_role text := auth.jwt() -> 'app_metadata' ->> 'role';
  target_meta jsonb;
  old_auth_role text;
  old_profile_role text;
  target_email text;
BEGIN
  IF NOT private.central_admin_aal2_gate() THEN RAISE EXCEPTION 'MFA_REQUIRED'; END IF;
  IF actor_role <> 'SUPER_ADMIN' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF new_role NOT IN ('SUPER_ADMIN', 'CONTENT_ADMIN', 'OPERATIONS_ADMIN', 'FACILITY_ADMIN') THEN
    RAISE EXCEPTION 'INVALID_ROLE';
  END IF;
  IF target_user_id IS NULL THEN RAISE EXCEPTION 'USER_ID_REQUIRED'; END IF;
  IF target_user_id = auth.uid() AND new_role <> 'SUPER_ADMIN' THEN
    RAISE EXCEPTION 'CANNOT_DOWNGRADE_OWN_SUPER_ADMIN_ACCOUNT';
  END IF;

  SELECT raw_app_meta_data, email INTO target_meta, target_email
  FROM auth.users WHERE id = target_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_FOUND'; END IF;
  old_auth_role := target_meta ->> 'role';

  SELECT central_role INTO old_profile_role
  FROM public.staff_profiles WHERE user_id = target_user_id FOR UPDATE;

  UPDATE auth.users
  SET raw_app_meta_data = jsonb_set(COALESCE(raw_app_meta_data, '{}'::jsonb), '{role}', to_jsonb(new_role), true),
      updated_at = now()
  WHERE id = target_user_id;

  UPDATE public.staff_profiles SET central_role = new_role, updated_at = now()
  WHERE user_id = target_user_id;
  IF NOT FOUND THEN
    INSERT INTO public.staff_profiles (user_id, full_name, role, active, central_role)
    VALUES (target_user_id, COALESCE(target_email, target_user_id::text), 'staff', true, new_role);
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data)
  VALUES (
    auth.uid(), 'RBAC_ROLE_CHANGED', 'auth.users', target_user_id::text,
    jsonb_build_object('auth_role', old_auth_role, 'profile_central_role', old_profile_role),
    jsonb_build_object('auth_role', new_role, 'profile_central_role', new_role)
  );

  RETURN jsonb_build_object('user_id', target_user_id, 'role', new_role, 'source_of_truth', 'auth.users.raw_app_meta_data.role');
END;
$function$;

-- These worker RPCs may still be used by ordinary facility managers. If the
-- caller is also a Central Admin, however, the session must be AAL2.
CREATE OR REPLACE FUNCTION public.claim_notification_jobs(p_limit integer DEFAULT 20)
RETURNS SETOF public.notification_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_central_admin() AND COALESCE(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' THEN
    RAISE EXCEPTION 'MFA_REQUIRED';
  END IF;
  IF NOT public.is_manager() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  RETURN QUERY
  UPDATE public.notification_jobs
  SET status = 'processing', attempts = attempts + 1
  WHERE id IN (
    SELECT id FROM public.notification_jobs
    WHERE status IN ('pending', 'failed') AND next_attempt_at <= NOW()
    ORDER BY next_attempt_at LIMIT p_limit FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_notification_job(p_job_id bigint, p_error text DEFAULT NULL)
RETURNS public.notification_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE result_row public.notification_jobs;
BEGIN
  IF public.is_central_admin() AND COALESCE(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' THEN
    RAISE EXCEPTION 'MFA_REQUIRED';
  END IF;
  IF NOT public.is_manager() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_error IS NULL THEN
    UPDATE public.notification_jobs SET status = 'sent', sent_at = NOW(), last_error = NULL
    WHERE id = p_job_id RETURNING * INTO result_row;
  ELSE
    UPDATE public.notification_jobs
    SET status = 'failed', last_error = p_error,
        next_attempt_at = NOW() + LEAST(INTERVAL '30 minutes', (2 ^ LEAST(attempts, 10)) * INTERVAL '1 second')
    WHERE id = p_job_id RETURNING * INTO result_row;
  END IF;
  RETURN result_row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.retry_notification_job(p_job_id bigint)
RETURNS public.notification_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE result_row public.notification_jobs;
BEGIN
  IF public.is_central_admin() AND COALESCE(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' THEN
    RAISE EXCEPTION 'MFA_REQUIRED';
  END IF;
  IF NOT public.is_manager() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  UPDATE public.notification_jobs
  SET status = 'pending', attempts = attempts + 1,
      next_attempt_at = NOW() + LEAST(INTERVAL '30 minutes', (2 ^ LEAST(attempts, 10)) * INTERVAL '1 second')
  WHERE id = p_job_id RETURNING * INTO result_row;
  RETURN result_row;
END;
$function$;

-- Trigger functions are invoked by PostgreSQL triggers; callers do not need
-- direct EXECUTE grants. Remove direct RPC access to those SECURITY DEFINER routines.
REVOKE ALL ON FUNCTION public.audit_survey_question_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enqueue_work_order_notification() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_activity_lifecycle() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_occurrence_lifecycle() FROM PUBLIC, anon, authenticated;

-- Manager-only RPCs stay authenticated but are never anonymous/public RPCs.
REVOKE ALL ON FUNCTION public.claim_notification_jobs(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_notification_jobs(integer) TO authenticated;
REVOKE ALL ON FUNCTION public.complete_notification_job(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_notification_job(bigint, text) TO authenticated;
REVOKE ALL ON FUNCTION public.retry_notification_job(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.retry_notification_job(bigint) TO authenticated;

-- Admin-only RPCs require an authenticated caller; their function bodies enforce role + AAL2.
REVOKE ALL ON FUNCTION public.admin_delete_activity(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_activity(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.list_central_admin_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_central_admin_users() TO authenticated;
REVOKE ALL ON FUNCTION public.set_central_admin_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_central_admin_role(uuid, text) TO authenticated;

COMMIT;
