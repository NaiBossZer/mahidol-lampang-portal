-- Phase 2: replace the four-value Central Admin role taxonomy with one boolean flag.
-- The migration preserves existing Central Admin accounts by converting recognized
-- legacy metadata to is_admin=true before removing the old role key.
BEGIN;

-- AAL2 remains mandatory for Central Admin database access, now keyed by is_admin.
CREATE OR REPLACE FUNCTION private.central_admin_aal2_gate()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'is_admin', 'false') <> 'true'
    OR COALESCE((auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$function$;

-- Backfill all known legacy Central Admin accounts before removing their role value.
UPDATE auth.users
SET raw_app_meta_data =
  (COALESCE(raw_app_meta_data, '{}'::jsonb) - 'role')
  || jsonb_build_object(
    'is_admin',
    CASE
      WHEN COALESCE(raw_app_meta_data ->> 'is_admin', 'false') = 'true'
        OR raw_app_meta_data ->> 'role' IN (
          'SUPER_ADMIN', 'CONTENT_ADMIN', 'OPERATIONS_ADMIN', 'FACILITY_ADMIN'
        )
      THEN true
      ELSE false
    END
  ),
  updated_at = now()
WHERE COALESCE(raw_app_meta_data ->> 'is_admin', 'false') <> 'true'
   OR raw_app_meta_data ? 'role';

-- Retire the mirrored role taxonomy. Keep the column temporarily for compatibility
-- with older integrations, but no longer use it as an authorization source.
UPDATE public.staff_profiles
SET central_role = NULL,
    updated_at = now()
WHERE central_role IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_central_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $function$
  SELECT COALESCE(auth.jwt() -> 'app_metadata' ->> 'is_admin', 'false') = 'true';
$function$;

REVOKE ALL ON FUNCTION public.is_central_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_central_admin() TO authenticated;

-- Keep the existing operational staff role for non-Admin domains, while the
-- Central Admin boundary is represented only by the boolean is_admin claim.
CREATE OR REPLACE FUNCTION public.app_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
  SELECT CASE
    WHEN COALESCE(auth.jwt() -> 'app_metadata' ->> 'is_admin', 'false') = 'true'
      THEN 'ADMIN'
    ELSE COALESCE((
      SELECT sp.role
      FROM public.staff_profiles sp
      WHERE sp.user_id = auth.uid() AND sp.active
    ), 'staff')
  END;
$function$;

-- The Admin user list exposes a boolean, not role strings.
DROP FUNCTION IF EXISTS public.list_central_admin_users();
CREATE FUNCTION public.list_central_admin_users()
RETURNS TABLE (
  user_id uuid,
  email text,
  full_name text,
  "position" text,
  department text,
  role text,
  active boolean,
  is_admin boolean,
  personnel_id text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
BEGIN
  IF NOT private.central_admin_aal2_gate() THEN RAISE EXCEPTION 'MFA_REQUIRED'; END IF;
  IF NOT public.is_central_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::text,
    COALESCE(NULLIF(sp.full_name, ''), NULLIF(u.raw_user_meta_data ->> 'full_name', ''), u.email)::text,
    sp.position,
    sp.department,
    sp.role,
    COALESCE(sp.active, true),
    COALESCE(u.raw_app_meta_data ->> 'is_admin', 'false') = 'true',
    sp.personnel_id,
    u.created_at,
    u.updated_at
  FROM auth.users u
  LEFT JOIN public.staff_profiles sp ON sp.user_id = u.id
  WHERE u.deleted_at IS NULL
  ORDER BY full_name ASC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_central_admin_access(
  target_user_id uuid,
  is_admin boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  target_meta jsonb;
  target_email text;
  old_is_admin boolean;
BEGIN
  IF NOT private.central_admin_aal2_gate() THEN RAISE EXCEPTION 'MFA_REQUIRED'; END IF;
  IF NOT public.is_central_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF target_user_id IS NULL THEN RAISE EXCEPTION 'USER_ID_REQUIRED'; END IF;
  IF is_admin IS NULL THEN RAISE EXCEPTION 'IS_ADMIN_REQUIRED'; END IF;
  IF target_user_id = auth.uid() AND is_admin = false THEN
    RAISE EXCEPTION 'CANNOT_REMOVE_OWN_ADMIN_ACCESS';
  END IF;

  SELECT raw_app_meta_data, email
    INTO target_meta, target_email
  FROM auth.users
  WHERE id = target_user_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_FOUND'; END IF;

  old_is_admin := COALESCE(target_meta ->> 'is_admin', 'false') = 'true';

  UPDATE auth.users
  SET raw_app_meta_data =
    (COALESCE(raw_app_meta_data, '{}'::jsonb) - 'role')
    || jsonb_build_object('is_admin', is_admin),
    updated_at = now()
  WHERE id = target_user_id;

  -- Ensure a profile exists for display purposes, but do not store a second
  -- authorization role in staff_profiles.
  INSERT INTO public.staff_profiles (user_id, full_name, role, active, central_role)
  VALUES (target_user_id, COALESCE(target_email, target_user_id::text), 'staff', true, NULL)
  ON CONFLICT (user_id) DO UPDATE
    SET central_role = NULL, updated_at = now();

  INSERT INTO public.audit_logs (
    actor_id, action, table_name, record_id, old_data, new_data
  ) VALUES (
    auth.uid(), 'ADMIN_ACCESS_CHANGED', 'auth.users', target_user_id::text,
    jsonb_build_object('is_admin', old_is_admin),
    jsonb_build_object('is_admin', is_admin)
  );

  RETURN jsonb_build_object('user_id', target_user_id, 'is_admin', is_admin);
END;
$function$;

-- Retire the legacy role mutation RPC. Prevent callers from assigning old role values.
DROP FUNCTION IF EXISTS public.set_central_admin_role(uuid, text);

REVOKE ALL ON FUNCTION public.list_central_admin_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_central_admin_users() TO authenticated;
REVOKE ALL ON FUNCTION public.set_central_admin_access(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_central_admin_access(uuid, boolean) TO authenticated;

-- High-impact activity deletion now treats every boolean Admin equally.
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
  IF NOT private.central_admin_aal2_gate() THEN RAISE EXCEPTION 'MFA_REQUIRED'; END IF;
  IF NOT public.is_central_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

  SELECT EXISTS(SELECT 1 FROM public.activities WHERE id = p_activity_id)
    INTO activity_exists;
  IF NOT activity_exists THEN RAISE EXCEPTION 'ACTIVITY_NOT_FOUND'; END IF;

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

REVOKE ALL ON FUNCTION public.admin_delete_activity(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_activity(uuid) TO authenticated;

COMMIT;
