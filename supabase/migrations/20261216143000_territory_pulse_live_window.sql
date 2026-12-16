-- Resserrer « En cours » : une sortie commencée depuis le début du jour local,
-- ou dans les deux dernières heures, et qui dure au plus 36 heures.
-- Les marchés et expositions stockés sur plusieurs mois sortent de ce signal.
-- Le jour local vient du téléphone (p_day_start), pas de minuit UTC.

BEGIN;

DROP FUNCTION IF EXISTS public.list_territory_pulse(double precision, double precision, double precision, timestamptz);

CREATE FUNCTION public.list_territory_pulse(
  p_lat double precision,
  p_lon double precision,
  p_radius_km double precision,
  p_now timestamptz DEFAULT now(),
  p_day_start timestamptz DEFAULT NULL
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
  v_day_start timestamptz;
  v_live_from timestamptz;
BEGIN
  IF p_lat IS NULL OR p_lon IS NULL OR p_now IS NULL
     OR p_lat < -90 OR p_lat > 90
     OR p_lon < -180 OR p_lon > 180 THEN
    RETURN '[]'::jsonb;
  END IF;

  IF p_day_start IS NOT NULL
     AND p_day_start <= p_now
     AND p_day_start >= p_now - interval '36 hours' THEN
    v_day_start := p_day_start;
  ELSE
    v_day_start := p_now - interval '18 hours';
  END IF;
  v_live_from := LEAST(v_day_start, p_now - interval '2 hours');
  v_origin := ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography;

  -- Sortie courte : en cours depuis le jour local, ou début dans les deux heures.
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
      e.ends_at IS NULL
      OR (e.ends_at >= e.starts_at AND e.ends_at <= e.starts_at + interval '36 hours')
    )
    AND (
      (e.starts_at > p_now AND e.starts_at <= p_now + interval '2 hours')
      OR (
        e.starts_at <= p_now
        AND e.starts_at >= v_live_from
        AND (
          (e.ends_at IS NOT NULL AND e.ends_at >= p_now)
          OR (e.ends_at IS NULL AND e.starts_at >= p_now - interval '2 hours')
        )
      )
    )
  ORDER BY
    CASE WHEN e.starts_at <= p_now THEN 0 ELSE 1 END,
    CASE WHEN e.starts_at <= p_now THEN e.starts_at END DESC,
    e.starts_at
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

REVOKE ALL ON FUNCTION public.list_territory_pulse(double precision, double precision, double precision, timestamptz, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_territory_pulse(double precision, double precision, double precision, timestamptz, timestamptz) TO anon, authenticated;

COMMIT;
