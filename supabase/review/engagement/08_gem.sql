BEGIN;
SET LOCAL search_path = public, extensions;
CREATE OR REPLACE FUNCTION public.territory_gem_event_eligible(
  p_event_id uuid,
  p_origin geography,
  p_radius_km smallint,
  p_day_start timestamptz,
  p_now timestamptz
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.events e
    WHERE e.id = p_event_id
      AND e.status = 'published'
      AND e.cancelled_at IS NULL AND e.visibility = 'public'
      AND e.location IS NOT NULL
      AND e.starts_at IS NOT NULL
      AND e.cover_url IS NOT NULL
      AND btrim(e.cover_url) <> ''
      AND (e.cover_url LIKE 'https://%' OR e.cover_url LIKE 'http://%')
      AND ST_DWithin(e.location, p_origin, p_radius_km * 1000)
      AND e.starts_at < p_day_start + interval '14 days'
      AND (
        (e.ends_at IS NOT NULL AND e.ends_at > p_now AND e.starts_at <= p_now)
        OR (e.starts_at >= p_day_start AND (e.ends_at IS NULL OR e.ends_at > p_now))
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.territory_gem_candidates(
  p_user_id uuid,
  p_origin geography,
  p_radius_km smallint,
  p_cell_key text,
  p_local_date date,
  p_day_start timestamptz,
  p_now timestamptz,
  p_exclude uuid
)
RETURNS TABLE (id uuid, score integer, tiebreak bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  WITH recent AS (
    SELECT e.category
    FROM public.territory_daily_gems g
    JOIN public.events e ON e.id = g.event_id
    WHERE g.user_id = p_user_id
      AND e.category IS NOT NULL
      AND NOT (
        g.local_date = p_local_date
        AND g.cell_key = p_cell_key
        AND g.radius_bucket = p_radius_km
      )
    ORDER BY g.local_date DESC, g.created_at DESC
    LIMIT 7
  )
  SELECT
    e.id,
    (
      CASE
        WHEN e.category IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM recent r WHERE r.category = e.category
        ) THEN 40 ELSE 0
      END
      + CASE
          WHEN ec.slug = 'insolite-ephemere'
            OR 'insolite-ephemere' = ANY (COALESCE(e.tags, ARRAY[]::text[]))
          THEN 25 ELSE 0
        END
      + CASE
          WHEN e.published_at IS NOT NULL
            AND e.published_at >= p_now - interval '7 days'
            AND e.published_at <= p_now
          THEN 20 ELSE 0
        END
      - round(40 * LEAST(1, ST_Distance(e.location, p_origin) / (p_radius_km * 1000)))::integer
      - CASE
          WHEN EXISTS (
            SELECT 1 FROM public.favorites f
            WHERE f.profile_id = p_user_id AND f.event_id = e.id
          ) OR EXISTS (
            SELECT 1 FROM public.event_likes l
            WHERE l.user_id = p_user_id AND l.event_id = e.id
          ) OR EXISTS (
            SELECT 1 FROM public.event_interests i
            WHERE i.user_id = p_user_id AND i.event_id = e.id
          ) THEN 30 ELSE 0
        END
      -- Score range without this penalty is [-70,85]. Keep a fallback in sparse areas.
      - CASE WHEN EXISTS (
          SELECT 1 FROM public.territory_daily_gems prior
          WHERE prior.user_id=p_user_id AND prior.event_id=e.id
            AND prior.local_date BETWEEN p_local_date-7 AND p_local_date-1
        ) THEN 200 ELSE 0 END
    )::integer AS score,
    hashtextextended(p_cell_key || '|' || p_local_date::text || '|' || e.id::text, 0) AS tiebreak
  FROM public.events e
  LEFT JOIN public.event_category ec ON ec.id = e.category
  WHERE e.status = 'published'
    AND e.cancelled_at IS NULL AND e.visibility = 'public'
    AND e.location IS NOT NULL
    AND e.starts_at IS NOT NULL
    AND e.cover_url IS NOT NULL
    AND btrim(e.cover_url) <> ''
    AND (e.cover_url LIKE 'https://%' OR e.cover_url LIKE 'http://%')
    AND ST_DWithin(e.location, p_origin, p_radius_km * 1000)
    AND e.starts_at < p_day_start + interval '14 days'
    AND (
      (e.ends_at IS NOT NULL AND e.ends_at > p_now AND e.starts_at <= p_now)
      OR (e.starts_at >= p_day_start AND (e.ends_at IS NULL OR e.ends_at > p_now))
    )
    AND (p_exclude IS NULL OR e.id <> p_exclude);
$$;
COMMIT;
