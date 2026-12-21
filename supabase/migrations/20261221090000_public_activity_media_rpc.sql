-- Public Activity Viewer: expose only approved post-event media for published activities.
-- The RPC returns a narrow projection and keeps activity_media itself private to Admins.
BEGIN;

CREATE OR REPLACE FUNCTION public.get_public_activity_media(p_activity_ids uuid[])
RETURNS TABLE (
  activity_id uuid,
  public_url text,
  display_order integer,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    media.activity_id,
    media.public_url,
    media.display_order,
    media.created_at
  FROM public.activity_media AS media
  INNER JOIN public.activities AS activity
    ON activity.id = media.activity_id
  WHERE activity.status = 'published'
    AND media.status = 'active'
    AND media.is_post_event IS TRUE
    AND media.public_url IS NOT NULL
    AND media.activity_id = ANY(COALESCE(p_activity_ids, ARRAY[]::uuid[]))
  ORDER BY media.activity_id, media.display_order, media.created_at DESC;
$function$;

-- Anonymous viewers may read published activity rows, but must never write them.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.activities FROM anon;

-- Gallery access is provided only through the narrow SECURITY DEFINER RPC.
-- Do not grant direct table access to anonymous viewers.
REVOKE ALL ON TABLE public.activity_media FROM anon;

REVOKE ALL ON FUNCTION public.get_public_activity_media(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_activity_media(uuid[]) TO anon, authenticated;

COMMIT;
