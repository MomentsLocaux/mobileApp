-- ALBUM-001 / lot 1 — sécurisation ciblée des surfaces existantes
-- DO NOT APPLY remotely without human validation.
-- Scope: comment stats must ignore future album-post comments; storage/read hardening notes.
-- Non-destructive. Leaves event-media public bucket untouched for historical URLs.

BEGIN;

-- Guard: if album_post_id already exists, keep stats scoped to event-level comments only.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'event_comments'
      AND column_name = 'album_post_id'
  ) THEN
    -- Function body replaced in the functional album migration once the column exists.
    NULL;
  END IF;
END $$;

-- Diagnostic helper (security-invoker): volume snapshot for historical media strategy.
CREATE OR REPLACE FUNCTION public.album_historical_media_volume()
RETURNS TABLE (
  official_media_rows bigint,
  events_with_cover bigint,
  approved_submissions bigint,
  pending_submissions bigint,
  rejected_submissions bigint,
  submission_likes bigint
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    (SELECT COUNT(*)::bigint FROM public.event_media),
    (SELECT COUNT(*)::bigint FROM public.events WHERE cover_url IS NOT NULL AND btrim(cover_url) <> ''),
    (SELECT COUNT(*)::bigint FROM public.event_media_submissions WHERE status = 'approved'),
    (SELECT COUNT(*)::bigint FROM public.event_media_submissions WHERE status = 'pending'),
    (SELECT COUNT(*)::bigint FROM public.event_media_submissions WHERE status = 'rejected'),
    (
      SELECT CASE
        WHEN to_regclass('public.event_media_submission_likes') IS NULL THEN 0::bigint
        ELSE (SELECT COUNT(*)::bigint FROM public.event_media_submission_likes)
      END
    );
$$;

REVOKE ALL ON FUNCTION public.album_historical_media_volume() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.album_historical_media_volume() TO authenticated;

COMMIT;
