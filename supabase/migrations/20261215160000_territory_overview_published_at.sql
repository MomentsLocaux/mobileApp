-- Mon territoire, lot 1.
-- DO NOT APPLY remotely without human validation.
--
-- published_at is set once, when an event becomes published.
-- Rows already published are backfilled from created_at. Drafts stay empty
-- until they actually publish, so a later publication is not dated in the past.
--
-- get_territory_overview is SECURITY DEFINER for the same reason as
-- list_map_viewport: one public-catalog scan, without calling can_view_event
-- per row. The predicate is status = published AND visibility = public.
-- Private events are never counted.

BEGIN;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

COMMENT ON COLUMN public.events.published_at IS
  'Set once when status becomes published. Already published rows are backfilled from created_at.';

CREATE OR REPLACE FUNCTION public.stamp_event_published_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status::text = 'published'
     AND NEW.published_at IS NULL
     AND (TG_OP = 'INSERT' OR OLD.status::text IS DISTINCT FROM 'published') THEN
    NEW.published_at := now();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.stamp_event_published_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stamp_event_published_at() TO authenticated, service_role;

DROP TRIGGER IF EXISTS trg_events_stamp_published_at ON public.events;
CREATE TRIGGER trg_events_stamp_published_at
  BEFORE INSERT OR UPDATE OF status ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.stamp_event_published_at();

CREATE INDEX IF NOT EXISTS idx_events_published_public
  ON public.events (published_at DESC)
  WHERE status = 'published'
    AND visibility = 'public'
    AND published_at IS NOT NULL;

-- Avoid lifecycle triggers and updated_at bumps on the historical catalog.
SET LOCAL session_replication_role = replica;

UPDATE public.events
SET published_at = created_at
WHERE status = 'published'
  AND published_at IS NULL
  AND created_at IS NOT NULL;

SET LOCAL session_replication_role = DEFAULT;

CREATE OR REPLACE FUNCTION public.get_territory_overview(
  p_lat double precision,
  p_lon double precision,
  p_radius_km double precision,
  p_day_start timestamptz,
  p_now timestamptz DEFAULT now(),
  p_since timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  result jsonb;
BEGIN
  IF p_lat IS NULL OR p_lon IS NULL OR p_day_start IS NULL
     OR p_lat < -90 OR p_lat > 90
     OR p_lon < -180 OR p_lon > 180
     OR p_now IS NULL THEN
    RETURN jsonb_build_object(
      'window_count', 0,
      'category_count', 0,
      'temporality', 0,
      'proximity', 0,
      'catalog14d', 0,
      'today_count', 0,
      'free_count', 0,
      'recent_count', 0,
      'since_count', 0,
      'schedule_uncertain', 0,
      'radius_km', 20,
      'dominant_city', NULL,
      'today_ids', '[]'::jsonb,
      'free_ids', '[]'::jsonb,
      'recent_ids', '[]'::jsonb,
      'since_ids', '[]'::jsonb,
      'today_truncated', false,
      'free_truncated', false,
      'recent_truncated', false,
      'since_truncated', false
    );
  END IF;

  WITH bounds AS (
    SELECT
      ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography AS origin,
      GREATEST(5::double precision, LEAST(80::double precision, COALESCE(p_radius_km, 20))) AS radius_km,
      p_day_start AS day_start,
      p_day_start + interval '1 day' AS day_end,
      p_day_start + interval '2 days' AS window_end,
      p_now AS ts,
      p_since AS since_at
  ),
  scoped AS (
    SELECT
      e.id,
      e.category,
      e.starts_at,
      e.ends_at,
      e.is_free,
      e.published_at,
      NULLIF(btrim(split_part(COALESCE(e.city, ''), ',', 1)), '') AS city,
      ST_Distance(e.location, b.origin) AS distance_m,
      b.radius_km,
      b.day_start,
      b.day_end,
      b.window_end,
      b.ts,
      b.since_at
    FROM public.events e
    CROSS JOIN bounds b
    WHERE e.status = 'published'
      AND e.visibility = 'public'
      AND e.location IS NOT NULL
      AND e.starts_at IS NOT NULL
      AND ST_DWithin(e.location, b.origin, b.radius_km * 1000)
      AND (
        (
          e.ends_at IS NOT NULL
          AND e.ends_at >= b.ts - interval '14 days'
          AND e.starts_at < b.ts + interval '14 days'
        )
        OR (
          e.ends_at IS NULL
          AND e.starts_at >= b.ts - interval '14 days'
          AND e.starts_at < b.ts + interval '14 days'
        )
        OR (
          e.published_at IS NOT NULL
          AND e.published_at >= b.ts - interval '24 hours'
          AND e.published_at <= b.ts
        )
      )
  ),
  flags AS (
    SELECT
      s.*,
      (
        s.starts_at < s.day_end
        AND (
          (s.ends_at IS NOT NULL AND s.ends_at >= s.day_start)
          OR (s.ends_at IS NULL AND s.starts_at >= s.day_start AND s.starts_at < s.day_end)
        )
      ) AS on_today,
      (
        s.starts_at < s.window_end
        AND (
          (s.ends_at IS NOT NULL AND s.ends_at >= s.day_start)
          OR (s.ends_at IS NULL AND s.starts_at >= s.day_start AND s.starts_at < s.window_end)
        )
      ) AS in_window,
      NOT (
        (s.ends_at IS NOT NULL AND s.ends_at < s.ts)
        OR (s.ends_at IS NULL AND s.starts_at < s.day_start)
      ) AS still_visible,
      (
        s.published_at IS NOT NULL
        AND s.published_at >= s.ts - interval '24 hours'
        AND s.published_at <= s.ts
      ) AS published_recently,
      (
        s.since_at IS NOT NULL
        AND s.published_at IS NOT NULL
        AND s.published_at > s.since_at
        AND s.published_at <= s.ts
      ) AS published_since_visit,
      CASE
        WHEN s.starts_at <= s.ts AND (
          (s.ends_at IS NOT NULL AND s.ends_at >= s.ts)
          OR (s.ends_at IS NULL AND s.starts_at >= s.day_start AND s.starts_at <= s.ts)
        ) THEN 1.0
        WHEN s.starts_at > s.ts AND s.starts_at <= s.ts + interval '2 hours' THEN 0.7
        WHEN s.starts_at >= s.day_start AND s.starts_at < s.day_end THEN 0.45
        ELSE 0.25
      END AS time_weight
    FROM scoped s
  ),
  totals AS (
    SELECT
      COUNT(*) FILTER (WHERE in_window)::integer AS window_count,
      COUNT(DISTINCT category) FILTER (WHERE in_window AND category IS NOT NULL)::integer AS category_count,
      COALESCE(ROUND(100 * AVG(time_weight) FILTER (WHERE in_window)), 0)::integer AS temporality,
      CASE
        WHEN COUNT(*) FILTER (WHERE in_window) = 0 THEN 0
        WHEN MAX(radius_km) <= 5 THEN 100
        ELSE COALESCE(ROUND(
          100.0 * COUNT(*) FILTER (
            WHERE in_window AND distance_m <= 5000
          ) / NULLIF(COUNT(*) FILTER (WHERE in_window), 0)
        ), 0)::integer
      END AS proximity,
      COUNT(*) FILTER (
        WHERE
          (ends_at IS NOT NULL AND ends_at >= ts - interval '14 days' AND starts_at < ts + interval '14 days')
          OR (ends_at IS NULL AND starts_at >= ts - interval '14 days' AND starts_at < ts + interval '14 days')
      )::integer AS catalog14d,
      COUNT(*) FILTER (WHERE on_today)::integer AS today_count,
      COUNT(*) FILTER (WHERE on_today AND is_free IS TRUE)::integer AS free_count,
      COUNT(*) FILTER (WHERE published_recently AND still_visible)::integer AS recent_count,
      COUNT(*) FILTER (WHERE published_since_visit AND still_visible)::integer AS since_count,
      COUNT(*) FILTER (WHERE in_window AND ends_at IS NULL)::integer AS schedule_uncertain,
      MAX(radius_km) AS radius_km
    FROM flags
  )
  SELECT jsonb_build_object(
    'window_count', t.window_count,
    'category_count', t.category_count,
    'temporality', LEAST(100, GREATEST(0, t.temporality)),
    'proximity', LEAST(100, GREATEST(0, t.proximity)),
    'catalog14d', t.catalog14d,
    'today_count', t.today_count,
    'free_count', t.free_count,
    'recent_count', t.recent_count,
    'since_count', t.since_count,
    'schedule_uncertain', t.schedule_uncertain,
    'radius_km', t.radius_km,
    'dominant_city', (
      SELECT f.city
      FROM flags f
      WHERE f.city IS NOT NULL AND f.in_window
      GROUP BY f.city
      ORDER BY COUNT(*) DESC, f.city
      LIMIT 1
    ),
    'today_ids', COALESCE((
      SELECT jsonb_agg(q.id ORDER BY q.starts_at, q.id)
      FROM (
        SELECT id, starts_at FROM flags WHERE on_today ORDER BY starts_at, id LIMIT 80
      ) q
    ), '[]'::jsonb),
    'free_ids', COALESCE((
      SELECT jsonb_agg(q.id ORDER BY q.starts_at, q.id)
      FROM (
        SELECT id, starts_at FROM flags WHERE on_today AND is_free IS TRUE ORDER BY starts_at, id LIMIT 80
      ) q
    ), '[]'::jsonb),
    'recent_ids', COALESCE((
      SELECT jsonb_agg(q.id ORDER BY q.published_at DESC, q.id)
      FROM (
        SELECT id, published_at FROM flags
        WHERE published_recently AND still_visible
        ORDER BY published_at DESC, id
        LIMIT 80
      ) q
    ), '[]'::jsonb),
    'since_ids', COALESCE((
      SELECT jsonb_agg(q.id ORDER BY q.published_at DESC, q.id)
      FROM (
        SELECT id, published_at FROM flags
        WHERE published_since_visit AND still_visible
        ORDER BY published_at DESC, id
        LIMIT 80
      ) q
    ), '[]'::jsonb),
    'today_truncated', t.today_count > 80,
    'free_truncated', t.free_count > 80,
    'recent_truncated', t.recent_count > 80,
    'since_truncated', t.since_count > 80
  )
  INTO result
  FROM totals t;

  RETURN COALESCE(result, jsonb_build_object(
    'window_count', 0,
    'category_count', 0,
    'temporality', 0,
    'proximity', 0,
    'catalog14d', 0,
    'today_count', 0,
    'free_count', 0,
    'recent_count', 0,
    'since_count', 0,
    'schedule_uncertain', 0,
    'radius_km', GREATEST(5, LEAST(80, COALESCE(p_radius_km, 20))),
    'dominant_city', NULL,
    'today_ids', '[]'::jsonb,
    'free_ids', '[]'::jsonb,
    'recent_ids', '[]'::jsonb,
    'since_ids', '[]'::jsonb,
    'today_truncated', false,
    'free_truncated', false,
    'recent_truncated', false,
    'since_truncated', false
  ));
END;
$$;

REVOKE ALL ON FUNCTION public.get_territory_overview(
  double precision, double precision, double precision, timestamptz, timestamptz, timestamptz
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_territory_overview(
  double precision, double precision, double precision, timestamptz, timestamptz, timestamptz
) TO anon, authenticated;

COMMENT ON FUNCTION public.get_territory_overview(
  double precision, double precision, double precision, timestamptz, timestamptz, timestamptz
) IS
  'Public catalog aggregates for the home territory. Counts published public events only. The client owns the 0-100 formula.';

COMMIT;
