-- Dashboard Viewer registration and Admin approval workflow.
-- Viewer access is separate from Central Admin and does not require AAL2/MFA.
BEGIN;

CREATE TABLE IF NOT EXISTS public.dashboard_viewer_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  organization text NOT NULL,
  position text,
  purpose text NOT NULL,
  status text NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification', 'pending_approval', 'approved', 'rejected', 'suspended', 'revoked')),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dashboard_viewer_requests_status_submitted_idx
  ON public.dashboard_viewer_access_requests (status, submitted_at DESC);

CREATE TABLE IF NOT EXISTS public.dashboard_viewer_access_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  target_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  request_id uuid,
  action text NOT NULL,
  old_status text,
  new_status text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.dashboard_viewer_access_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dashboard_viewer_access_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.dashboard_viewer_access_requests FROM anon, authenticated;
GRANT SELECT ON public.dashboard_viewer_access_requests TO authenticated;
REVOKE ALL ON public.dashboard_viewer_access_audit_logs FROM anon, authenticated;

DROP POLICY IF EXISTS "Viewer can read own access request" ON public.dashboard_viewer_access_requests;
CREATE POLICY "Viewer can read own access request"
  ON public.dashboard_viewer_access_requests
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION private.sync_dashboard_viewer_access_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  metadata jsonb;
  confirmed boolean;
BEGIN
  metadata := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  confirmed := NEW.email_confirmed_at IS NOT NULL OR NEW.confirmed_at IS NOT NULL;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(metadata ->> 'account_type', '') = 'dashboard_viewer' THEN
      INSERT INTO public.dashboard_viewer_access_requests (
        user_id, email, full_name, organization, "position", purpose, status
      ) VALUES (
        NEW.id,
        COALESCE(NEW.email, ''),
        COALESCE(NULLIF(btrim(metadata ->> 'full_name'), ''), 'ไม่ระบุชื่อ'),
        COALESCE(NULLIF(btrim(metadata ->> 'organization'), ''), 'ไม่ระบุหน่วยงาน'),
        NULLIF(btrim(metadata ->> 'position'), ''),
        COALESCE(NULLIF(btrim(metadata ->> 'purpose'), ''), 'ขอเข้าถึง Dashboard'),
        CASE WHEN confirmed THEN 'pending_approval' ELSE 'pending_verification' END
      )
      ON CONFLICT (user_id) DO NOTHING;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND confirmed AND OLD.email_confirmed_at IS NULL AND OLD.confirmed_at IS NULL THEN
    UPDATE public.dashboard_viewer_access_requests
    SET status = 'pending_approval', updated_at = now()
    WHERE user_id = NEW.id AND status = 'pending_verification';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS sync_dashboard_viewer_access_request ON auth.users;
CREATE TRIGGER sync_dashboard_viewer_access_request
  AFTER INSERT OR UPDATE OF email_confirmed_at, confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.sync_dashboard_viewer_access_request();
REVOKE ALL ON FUNCTION private.sync_dashboard_viewer_access_request() FROM PUBLIC, anon, authenticated;

-- Shared MFA gate used by the Viewer approval RPCs. Admin authorization is checked separately.
CREATE OR REPLACE FUNCTION private.central_admin_aal2_gate()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'is_admin', 'false') <> 'true'
    OR COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$function$;
REVOKE ALL ON FUNCTION private.central_admin_aal2_gate() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.central_admin_aal2_gate() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_dashboard_viewer_access_requests()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT private.central_admin_aal2_gate() THEN RAISE EXCEPTION 'MFA_REQUIRED'; END IF;
  IF NOT public.is_central_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(to_jsonb(r) ORDER BY
      CASE r.status WHEN 'pending_approval' THEN 0 WHEN 'pending_verification' THEN 1 ELSE 2 END,
      r.submitted_at DESC
    )
    FROM (
      SELECT id, user_id, email, full_name, organization, "position", purpose,
             status, reviewed_by, reviewed_at, review_note, submitted_at
      FROM public.dashboard_viewer_access_requests
    ) r
  ), '[]'::jsonb);
END;
$function$;

CREATE OR REPLACE FUNCTION public.review_dashboard_viewer_access_request(
  p_request_id uuid,
  p_decision text,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  request_row public.dashboard_viewer_access_requests%ROWTYPE;
  next_status text;
BEGIN
  IF NOT private.central_admin_aal2_gate() THEN RAISE EXCEPTION 'MFA_REQUIRED'; END IF;
  IF NOT public.is_central_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_request_id IS NULL THEN RAISE EXCEPTION 'REQUEST_ID_REQUIRED'; END IF;

  next_status := CASE p_decision
    WHEN 'approve' THEN 'approved'
    WHEN 'reject' THEN 'rejected'
    WHEN 'suspend' THEN 'suspended'
    WHEN 'revoke' THEN 'revoked'
    ELSE NULL
  END;
  IF next_status IS NULL THEN RAISE EXCEPTION 'INVALID_DECISION'; END IF;

  SELECT * INTO request_row
  FROM public.dashboard_viewer_access_requests
  WHERE id = p_request_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'REQUEST_NOT_FOUND'; END IF;
  IF request_row.status = 'pending_verification' THEN
    RAISE EXCEPTION 'EMAIL_NOT_VERIFIED';
  END IF;
  IF request_row.status = 'rejected' AND p_decision IN ('suspend', 'revoke') THEN
    RAISE EXCEPTION 'REQUEST_NOT_APPROVED';
  END IF;

  UPDATE public.dashboard_viewer_access_requests
  SET status = next_status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = NULLIF(btrim(p_note), ''),
      updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.dashboard_viewer_access_audit_logs (
    actor_id, target_user_id, request_id, action, old_status, new_status, note
  ) VALUES (
    auth.uid(), request_row.user_id, request_row.id,
    'VIEWER_ACCESS_' || upper(next_status),
    request_row.status, next_status, NULLIF(btrim(p_note), '')
  );

  RETURN jsonb_build_object(
    'request_id', p_request_id,
    'user_id', request_row.user_id,
    'status', next_status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.list_dashboard_viewer_access_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_dashboard_viewer_access_requests() TO authenticated;
REVOKE ALL ON FUNCTION public.review_dashboard_viewer_access_request(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_dashboard_viewer_access_request(uuid, text, text) TO authenticated;

COMMIT;
