-- Fix ambiguous ORDER BY reference to the RETURNS TABLE output parameter full_name.
-- Use the third SELECT expression as the sort key while preserving the Admin AAL2 gate.
CREATE OR REPLACE FUNCTION public.list_central_admin_users()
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
  FROM auth.users AS u
  LEFT JOIN public.staff_profiles AS sp ON sp.user_id = u.id
  WHERE u.deleted_at IS NULL
  ORDER BY 3 ASC;
END;
$function$;
