-- ALBUM-001 — cible stable pour commenter une photo
-- Crée ou retrouve la publication album avant un commentaire.
-- Les photos officielles n'ont pas de ligne tant que personne ne commente.

BEGIN;

CREATE OR REPLACE FUNCTION public.ensure_album_post_for_comment(
  p_event_id uuid,
  p_submission_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  existing uuid;
  created uuid;
  submission_author uuid;
  submission_status text;
  event_creator uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = p_event_id) THEN
    RAISE EXCEPTION 'event not found';
  END IF;

  IF p_submission_id IS NOT NULL THEN
    SELECT s.album_post_id, s.author_id, s.status
      INTO existing, submission_author, submission_status
    FROM public.event_media_submissions s
    WHERE s.id = p_submission_id
      AND s.event_id = p_event_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'submission not found';
    END IF;

    IF submission_status IS DISTINCT FROM 'approved' AND submission_author IS DISTINCT FROM uid THEN
      RAISE EXCEPTION 'submission not visible';
    END IF;

    IF existing IS NOT NULL THEN
      RETURN existing;
    END IF;

    created := public.album_stable_uuid('event_media_submission', p_submission_id::text);
    INSERT INTO public.event_album_posts (
      id, event_id, author_id, source, caption, status,
      media_count, visible_media_count, published_at, created_at, updated_at
    )
    SELECT
      created,
      s.event_id,
      s.author_id,
      'community',
      NULL,
      CASE WHEN s.status = 'approved' THEN 'published' ELSE 'pending' END,
      1,
      CASE WHEN s.status = 'approved' THEN 1 ELSE 0 END,
      CASE WHEN s.status = 'approved' THEN s.created_at ELSE NULL END,
      s.created_at,
      now()
    FROM public.event_media_submissions s
    WHERE s.id = p_submission_id
    ON CONFLICT (id) DO NOTHING;

    UPDATE public.event_media_submissions
    SET album_post_id = created
    WHERE id = p_submission_id
      AND album_post_id IS NULL;

    RETURN created;
  END IF;

  SELECT p.id
    INTO existing
  FROM public.event_album_posts p
  WHERE p.event_id = p_event_id
    AND p.source = 'official_import'
    AND p.status <> 'deleted'
  ORDER BY p.created_at
  LIMIT 1;

  IF existing IS NOT NULL THEN
    RETURN existing;
  END IF;

  SELECT e.creator_id INTO event_creator FROM public.events e WHERE e.id = p_event_id;
  created := public.album_stable_uuid('event_cover', p_event_id::text);

  INSERT INTO public.event_album_posts (
    id, event_id, author_id, source, caption, status,
    media_count, visible_media_count, published_at, created_at, updated_at
  ) VALUES (
    created,
    p_event_id,
    event_creator,
    'official_import',
    NULL,
    'published',
    1,
    1,
    now(),
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN created;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_album_post_for_comment(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_album_post_for_comment(uuid, uuid) TO authenticated;

COMMIT;
