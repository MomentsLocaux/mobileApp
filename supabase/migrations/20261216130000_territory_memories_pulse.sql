-- Moments vécus et pouls local.
-- Lectures seules. Pas de table de feed, pas de vue matérialisée, pas de cron.
-- Le seuil d'intérêt (10) est celui du filtre « tendance » déjà exposé dans l'app.
-- Ne pas appliquer sans validation humaine.

BEGIN;

CREATE OR REPLACE FUNCTION public.list_territory_memories(
  p_lat double precision,
  p_lon double precision,
  p_radius_km double precision,
  p_now timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_items jsonb := '[]'::jsonb;
  v_events jsonb := '{}'::jsonb;
  v_authors jsonb := '{}'::jsonb;
  v_blocked boolean;
  rec record;
BEGIN
  IF p_lat IS NULL OR p_lon IS NULL OR p_now IS NULL
     OR p_lat < -90 OR p_lat > 90
     OR p_lon < -180 OR p_lon > 180 THEN
    RETURN '[]'::jsonb;
  END IF;

  FOR rec IN
    SELECT *
    FROM (
      SELECT
        p.id,
        p.event_id,
        p.author_id,
        p.published_at,
        LEFT(COALESCE(NULLIF(btrim(p.caption), ''), NULLIF(btrim(e.title), '')), 140) AS title,
        p.reaction_love_count,
        p.reaction_applause_count,
        p.reaction_fire_count,
        p.comment_count,
        COALESCE(
          (
            SELECT s.url
            FROM public.event_media_submissions s
            WHERE s.album_post_id = p.id
              AND s.status = 'approved'
              AND s.url ~ '^https?://'
            ORDER BY s.sort_order, s.created_at
            LIMIT 1
          ),
          CASE WHEN e.cover_url ~ '^https?://' THEN e.cover_url ELSE NULL END
        ) AS image_url,
        COALESCE(
          (
            SELECT 'submission:' || s.id::text
            FROM public.event_media_submissions s
            WHERE s.album_post_id = p.id
              AND s.status = 'approved'
            ORDER BY s.sort_order, s.created_at
            LIMIT 1
          ),
          'official:' || p.event_id::text
        ) AS view_key
      FROM public.events e
      JOIN public.event_album_posts p ON p.event_id = e.id
      WHERE e.status = 'published'
        AND e.visibility = 'public'
        AND e.location IS NOT NULL
        AND ST_DWithin(
          e.location,
          ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography,
          GREATEST(5::double precision, LEAST(80::double precision, COALESCE(p_radius_km, 20))) * 1000
        )
        AND p.status = 'published'
        AND p.visible_media_count > 0
        AND p.published_at IS NOT NULL
      ORDER BY p.published_at DESC, p.id
      LIMIT 200
    ) candidates
    WHERE candidates.image_url IS NOT NULL
      AND candidates.title IS NOT NULL
  LOOP
    EXIT WHEN jsonb_array_length(v_items) >= 12;

    IF COALESCE((v_events ->> rec.event_id::text)::int, 0) >= 2 THEN
      CONTINUE;
    END IF;
    IF rec.author_id IS NOT NULL
       AND COALESCE((v_authors ->> rec.author_id::text)::int, 0) >= 2 THEN
      CONTINUE;
    END IF;

    v_blocked := false;
    IF auth.uid() IS NOT NULL
       AND rec.author_id IS NOT NULL
       AND to_regclass('public.user_blocks') IS NOT NULL THEN
      EXECUTE
        'SELECT EXISTS (
           SELECT 1 FROM public.user_blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = $2)
              OR (b.blocker_id = $2 AND b.blocked_id = $1)
         )'
      INTO v_blocked
      USING auth.uid(), rec.author_id;
      IF v_blocked THEN
        CONTINUE;
      END IF;
    END IF;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'post_id', rec.id,
      'event_id', rec.event_id,
      'view_key', rec.view_key,
      'title', rec.title,
      'image_url', rec.image_url,
      'love_count', rec.reaction_love_count,
      'applause_count', rec.reaction_applause_count,
      'fire_count', rec.reaction_fire_count,
      'comment_count', rec.comment_count,
      'published_at', rec.published_at
    ));
    v_events := jsonb_set(
      v_events,
      ARRAY[rec.event_id::text],
      to_jsonb(COALESCE((v_events ->> rec.event_id::text)::int, 0) + 1)
    );
    IF rec.author_id IS NOT NULL THEN
      v_authors := jsonb_set(
        v_authors,
        ARRAY[rec.author_id::text],
        to_jsonb(COALESCE((v_authors ->> rec.author_id::text)::int, 0) + 1)
      );
    END IF;
  END LOOP;

  RETURN v_items;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_territory_pulse(
  p_lat double precision,
  p_lon double precision,
  p_radius_km double precision,
  p_now timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_items jsonb := '[]'::jsonb;
  v_used uuid[] := ARRAY[]::uuid[];
  v_item jsonb;
  v_radius double precision := GREATEST(5::double precision, LEAST(80::double precision, COALESCE(p_radius_km, 20)));
  v_origin geography;
BEGIN
  IF p_lat IS NULL OR p_lon IS NULL OR p_now IS NULL
     OR p_lat < -90 OR p_lat > 90
     OR p_lon < -180 OR p_lon > 180 THEN
    RETURN '[]'::jsonb;
  END IF;

  v_origin := ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography;

  -- En cours, ou début dans les deux heures. Prioritaire pour ne pas le masquer derrière une publication.
  SELECT jsonb_build_object(
    'kind', 'starting_soon',
    'event_id', e.id,
    'post_id', NULL,
    'view_key', NULL,
    'title', LEFT(btrim(e.title), 140),
    'city', NULLIF(btrim(split_part(COALESCE(e.city, ''), ',', 1)), ''),
    'occurred_at', e.starts_at,
    'count', NULL,
    'live', e.starts_at <= p_now
  )
  INTO v_item
  FROM public.events e
  WHERE e.status = 'published'
    AND e.visibility = 'public'
    AND e.location IS NOT NULL
    AND e.starts_at IS NOT NULL
    AND NULLIF(btrim(e.title), '') IS NOT NULL
    AND ST_DWithin(e.location, v_origin, v_radius * 1000)
    AND (
      (e.ends_at IS NOT NULL AND e.starts_at <= p_now AND e.ends_at >= p_now)
      OR (e.ends_at IS NULL AND e.starts_at <= p_now AND e.starts_at >= p_now - interval '2 hours')
      OR (e.starts_at > p_now AND e.starts_at <= p_now + interval '2 hours')
    )
  ORDER BY CASE WHEN e.starts_at <= p_now THEN 0 ELSE 1 END, e.starts_at
  LIMIT 1;

  IF v_item IS NOT NULL THEN
    v_items := v_items || jsonb_build_array(v_item);
    v_used := array_append(v_used, (v_item ->> 'event_id')::uuid);
  END IF;

  SELECT jsonb_build_object(
    'kind', 'new_event',
    'event_id', e.id,
    'post_id', NULL,
    'view_key', NULL,
    'title', LEFT(btrim(e.title), 140),
    'city', NULLIF(btrim(split_part(COALESCE(e.city, ''), ',', 1)), ''),
    'occurred_at', e.published_at,
    'count', NULL,
    'live', false
  )
  INTO v_item
  FROM public.events e
  WHERE e.status = 'published'
    AND e.visibility = 'public'
    AND e.location IS NOT NULL
    AND e.published_at IS NOT NULL
    AND e.published_at >= p_now - interval '7 days'
    AND e.published_at <= p_now
    AND NULLIF(btrim(e.title), '') IS NOT NULL
    AND NOT (e.id = ANY(v_used))
    AND NOT (e.ends_at IS NOT NULL AND e.ends_at < p_now)
    AND ST_DWithin(e.location, v_origin, v_radius * 1000)
  ORDER BY e.published_at DESC
  LIMIT 1;

  IF v_item IS NOT NULL THEN
    v_items := v_items || jsonb_build_array(v_item);
    v_used := array_append(v_used, (v_item ->> 'event_id')::uuid);
  END IF;

  SELECT jsonb_build_object(
    'kind', 'memory',
    'event_id', e.id,
    'post_id', p.id,
    'view_key', COALESCE(
      (
        SELECT 'submission:' || s.id::text
        FROM public.event_media_submissions s
        WHERE s.album_post_id = p.id
          AND s.status = 'approved'
        ORDER BY s.sort_order, s.created_at
        LIMIT 1
      ),
      'official:' || e.id::text
    ),
    'title', LEFT(COALESCE(NULLIF(btrim(p.caption), ''), btrim(e.title)), 140),
    'city', NULLIF(btrim(split_part(COALESCE(e.city, ''), ',', 1)), ''),
    'occurred_at', p.published_at,
    'count', NULL,
    'live', false
  )
  INTO v_item
  FROM public.events e
  JOIN public.event_album_posts p ON p.event_id = e.id
  WHERE e.status = 'published'
    AND e.visibility = 'public'
    AND e.location IS NOT NULL
    AND NOT (e.id = ANY(v_used))
    AND ST_DWithin(e.location, v_origin, v_radius * 1000)
    AND p.status = 'published'
    AND p.visible_media_count > 0
    AND p.published_at IS NOT NULL
    AND p.published_at >= p_now - interval '7 days'
    AND p.published_at <= p_now
    AND COALESCE(NULLIF(btrim(p.caption), ''), NULLIF(btrim(e.title), '')) IS NOT NULL
  ORDER BY p.published_at DESC
  LIMIT 1;

  IF v_item IS NOT NULL THEN
    v_items := v_items || jsonb_build_array(v_item);
    v_used := array_append(v_used, (v_item ->> 'event_id')::uuid);
  END IF;

  -- Agrégat public. Pas de like, pas de favori, pas de check-in, pas de nom.
  SELECT jsonb_build_object(
    'kind', 'interest',
    'event_id', picked.id,
    'post_id', NULL,
    'view_key', NULL,
    'title', picked.title,
    'city', picked.city,
    'occurred_at', NULL,
    'count', picked.interest_count,
    'live', false
  )
  INTO v_item
  FROM (
    SELECT
      e.id,
      LEFT(btrim(e.title), 140) AS title,
      NULLIF(btrim(split_part(COALESCE(e.city, ''), ',', 1)), '') AS city,
      (
        SELECT COUNT(*)::int
        FROM public.event_interests ei
        WHERE ei.event_id = e.id
      ) AS interest_count
    FROM public.events e
    WHERE e.status = 'published'
      AND e.visibility = 'public'
      AND e.location IS NOT NULL
      AND e.starts_at IS NOT NULL
      AND e.starts_at < p_now + interval '14 days'
      AND NULLIF(btrim(e.title), '') IS NOT NULL
      AND NOT (e.id = ANY(v_used))
      AND NOT (e.ends_at IS NOT NULL AND e.ends_at < p_now)
      AND NOT (e.ends_at IS NULL AND e.starts_at < p_now - interval '2 hours')
      AND ST_DWithin(e.location, v_origin, v_radius * 1000)
  ) picked
  WHERE picked.interest_count >= 10
  ORDER BY picked.interest_count DESC, picked.id
  LIMIT 1;

  IF v_item IS NOT NULL THEN
    v_items := v_items || jsonb_build_array(v_item);
  END IF;

  RETURN v_items;
END;
$$;

REVOKE ALL ON FUNCTION public.list_territory_memories(double precision, double precision, double precision, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_territory_pulse(double precision, double precision, double precision, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_territory_memories(double precision, double precision, double precision, timestamptz) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_territory_pulse(double precision, double precision, double precision, timestamptz) TO anon, authenticated;

COMMIT;
