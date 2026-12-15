-- ALBUM-001 / lot 3 — backfill historique idempotent
-- DO NOT APPLY remotely without human validation.
-- Strategy confirmed by PRD volume snapshot:
--   covers ~109k → adapter virtuel (pas de matérialisation massive)
--   approved submissions ~1 → matérialisation 1:1 post community
-- Stable IDs: uuid derived from submission id via namespace UUID (pgcrypto + md5).

BEGIN;

CREATE OR REPLACE FUNCTION public.album_stable_uuid(p_namespace text, p_key text)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT (
    substr(md5(p_namespace || ':' || p_key), 1, 8) || '-' ||
    substr(md5(p_namespace || ':' || p_key), 9, 4) || '-' ||
    '5' || substr(md5(p_namespace || ':' || p_key), 13, 3) || '-' ||
    'a' || substr(md5(p_namespace || ':' || p_key), 17, 3) || '-' ||
    substr(md5(p_namespace || ':' || p_key), 21, 12)
  )::uuid;
$$;

-- Materialize approved community submissions that are not yet linked.
WITH candidates AS (
  SELECT
    s.id AS submission_id,
    s.event_id,
    s.author_id,
    s.created_at,
    public.album_stable_uuid('event_media_submission', s.id::text) AS post_id
  FROM public.event_media_submissions s
  WHERE s.status = 'approved'
    AND s.album_post_id IS NULL
),
inserted_posts AS (
  INSERT INTO public.event_album_posts (
    id,
    event_id,
    author_id,
    source,
    caption,
    status,
    media_count,
    visible_media_count,
    published_at,
    created_at,
    updated_at
  )
  SELECT
    c.post_id,
    c.event_id,
    c.author_id,
    'community',
    NULL,
    'published',
    1,
    1,
    c.created_at,
    c.created_at,
    now()
  FROM candidates c
  ON CONFLICT (id) DO NOTHING
  RETURNING id
)
UPDATE public.event_media_submissions s
SET album_post_id = c.post_id,
    sort_order = 0
FROM candidates c
WHERE s.id = c.submission_id
  AND s.album_post_id IS NULL;

-- Optional like migration only when a submission maps to exactly one post.
INSERT INTO public.event_album_post_reactions (post_id, user_id, reaction, created_at, updated_at)
SELECT
  s.album_post_id,
  l.user_id,
  'love',
  l.created_at,
  l.created_at
FROM public.event_media_submission_likes l
JOIN public.event_media_submissions s ON s.id = l.submission_id
WHERE s.album_post_id IS NOT NULL
ON CONFLICT (post_id, user_id) DO NOTHING;

-- Refresh reaction counters for touched posts.
UPDATE public.event_album_posts p
SET
  reaction_love_count = (
    SELECT COUNT(*) FROM public.event_album_post_reactions r
    WHERE r.post_id = p.id AND r.reaction = 'love'
  ),
  reaction_applause_count = (
    SELECT COUNT(*) FROM public.event_album_post_reactions r
    WHERE r.post_id = p.id AND r.reaction = 'applause'
  ),
  reaction_fire_count = (
    SELECT COUNT(*) FROM public.event_album_post_reactions r
    WHERE r.post_id = p.id AND r.reaction = 'fire'
  ),
  updated_at = now()
WHERE p.source = 'community';

COMMIT;
