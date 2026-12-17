-- MEMORY-FEED-001. Ordinary discussions never opt in implicitly.
ALTER TABLE public.event_comments ADD COLUMN is_memory boolean NOT NULL DEFAULT false
  CHECK (NOT is_memory OR (parent_comment_id IS NULL AND album_post_id IS NULL AND rating IS NULL));

CREATE INDEX event_memory_by_event_time ON public.event_comments(event_id, created_at DESC, id DESC)
  WHERE parent_comment_id IS NULL AND album_post_id IS NULL AND (is_memory OR rating IS NOT NULL);
CREATE INDEX event_memory_replies ON public.event_comments(parent_comment_id, created_at)
  WHERE parent_comment_id IS NOT NULL;

-- Only the caller's own visibility is exposed. Reverse blocks aren't readable through table RLS.
CREATE FUNCTION public.can_view_memory_author(p_author uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT public.is_profile_active(p_author)
    AND (auth.uid() IS NULL OR NOT public.users_blocked_either_way(auth.uid(), p_author))
$$;

-- Invoker rights preserve RLS on events, media, comments, reactions and profiles.
CREATE FUNCTION public.list_territory_memories_v2(
  p_lat double precision, p_lon double precision, p_radius_km double precision,
  p_before timestamptz DEFAULT NULL, p_id uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, extensions, pg_temp
AS $$
  WITH nearby AS MATERIALIZED (
    SELECT e.id, e.title, e.city, e.starts_at, e.ends_at
    FROM public.events e
    WHERE e.status = 'published' AND e.visibility = 'public'
      AND p_lat BETWEEN -90 AND 90 AND p_lon BETWEEN -180 AND 180
      AND ST_DWithin(e.location, ST_SetSRID(ST_MakePoint(p_lon,p_lat),4326)::geography,
        greatest(5,least(80,coalesce(p_radius_km,20))) * 1000)
  ), candidates AS (
    SELECT p.id, p.event_id, p.author_id, p.published_at AS stamp,
      'photo' AS kind, p.caption AS body, NULL::int AS rating,
      media.url AS image_url, 'submission:' || media.id AS view_key,
      p.reaction_love_count AS love_count, p.reaction_applause_count AS applause_count,
      p.reaction_fire_count AS fire_count, p.comment_count
    FROM nearby e JOIN public.event_album_posts p ON p.event_id = e.id
    CROSS JOIN LATERAL (
      SELECT s.url, s.id FROM public.event_media_submissions s
      WHERE s.event_id = e.id AND s.album_post_id = p.id AND s.status = 'approved'
        AND s.url ~ '^https?://'
      ORDER BY s.sort_order, s.created_at, s.id LIMIT 1
    ) media
    WHERE p.status = 'published' AND p.source = 'community' AND p.visible_media_count > 0
      AND p.published_at <= now()
      AND (p_before IS NULL OR (p.published_at,p.id) < (p_before,p_id))
    UNION ALL
    SELECT c.id, c.event_id, c.author_id, c.created_at,
      CASE WHEN c.rating IS NULL THEN 'story' ELSE 'review' END,
      c.message, c.rating::int, NULL, 'comment:' || c.id, 0, 0, 0, NULL
    FROM nearby e JOIN public.event_comments c ON c.event_id = e.id
    WHERE c.parent_comment_id IS NULL AND c.album_post_id IS NULL
      AND (c.is_memory OR c.rating IS NOT NULL)
      AND c.created_at BETWEEN e.starts_at AND now() AND btrim(c.message) <> ''
      AND (c.is_memory OR (c.rating BETWEEN 1 AND 5 AND c.created_at >= coalesce(e.ends_at,e.starts_at)))
      AND (p_before IS NULL OR (c.created_at,c.id) < (p_before,p_id))
  ), page AS MATERIALIZED (
    SELECT * FROM candidates WHERE public.can_view_memory_author(author_id)
    ORDER BY stamp DESC, id DESC LIMIT 12
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'post_id', p.id, 'event_id', p.event_id, 'kind', p.kind, 'view_key', p.view_key,
    'event_title', e.title, 'title', coalesce(nullif(btrim(p.body),''),e.title),
    'body', p.body, 'city', e.city, 'published_at', p.stamp, 'image_url', p.image_url,
    'author_id', a.id, 'author_name', a.display_name, 'avatar_url', a.avatar_url, 'rating', p.rating,
    'love_count', p.love_count, 'applause_count', p.applause_count, 'fire_count', p.fire_count,
    'selected', r.reaction, 'comment_count', coalesce(p.comment_count, (
      SELECT count(*) FROM public.event_comments child WHERE child.parent_comment_id = p.id
        AND child.event_id = p.event_id AND public.can_view_memory_author(child.author_id)
    ))
  ) ORDER BY p.stamp DESC,p.id DESC),'[]'::jsonb)
  FROM page p JOIN nearby e ON e.id = p.event_id
  LEFT JOIN public.profiles a ON a.id = p.author_id
  LEFT JOIN public.event_album_post_reactions r
    ON p.kind = 'photo' AND r.post_id = p.id AND r.user_id = (SELECT auth.uid())
$$;

CREATE FUNCTION public.list_story_comments(p_event uuid, p_post uuid DEFAULT NULL, p_parent uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'author_id', c.author_id, 'message', c.message, 'created_at', c.created_at,
    'mentions', c.mentions, 'parent_comment_id', c.parent_comment_id,
    'author', jsonb_build_object('display_name', a.display_name, 'avatar_url', a.avatar_url)
  ) ORDER BY c.created_at,c.id),'[]'::jsonb)
  FROM public.event_comments c JOIN public.events e ON e.id = c.event_id
  LEFT JOIN public.profiles a ON a.id = c.author_id
  WHERE c.event_id = p_event AND e.status = 'published' AND e.visibility = 'public'
    AND public.can_view_memory_author(c.author_id)
    AND c.album_post_id IS NOT DISTINCT FROM p_post
    AND c.parent_comment_id IS NOT DISTINCT FROM p_parent
    AND c.rating IS NULL AND NOT c.is_memory
    AND (p_post IS NULL OR EXISTS (SELECT 1 FROM public.event_album_posts p
      WHERE p.id=p_post AND p.event_id=p_event AND p.status='published' AND public.can_view_memory_author(p.author_id)))
    AND (p_parent IS NULL OR EXISTS (SELECT 1 FROM public.event_comments root
      WHERE root.id=p_parent AND root.event_id=p_event AND public.can_view_memory_author(root.author_id)))
$$;

REVOKE ALL ON FUNCTION public.can_view_memory_author(uuid),
  public.list_territory_memories_v2(double precision,double precision,double precision,timestamptz,uuid),
  public.list_story_comments(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_view_memory_author(uuid),
  public.list_territory_memories_v2(double precision,double precision,double precision,timestamptz,uuid),
  public.list_story_comments(uuid,uuid,uuid) TO anon, authenticated;
