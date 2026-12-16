-- Pépite du jour.
-- Do not apply remotely without human validation.
--
-- One row per signed-in user, local day, territory cell and radius bucket.
-- Selection and the single replacement live here. The client only reveals.
-- Guests have no row: the function refuses a missing auth.uid().

BEGIN;

CREATE TABLE IF NOT EXISTS public.territory_daily_gems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  local_date date NOT NULL,
  cell_key text NOT NULL,
  radius_bucket smallint NOT NULL CHECK (radius_bucket IN (5, 20, 40, 80)),
  event_id uuid NOT NULL REFERENCES public.events (id) ON DELETE CASCADE,
  revealed_at timestamptz,
  replaced_from_event_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT territory_daily_gems_key UNIQUE (user_id, local_date, cell_key, radius_bucket)
);

COMMENT ON TABLE public.territory_daily_gems IS
  'Daily home gem for one account, cell and radius. Not an activity feed.';

CREATE INDEX IF NOT EXISTS idx_territory_daily_gems_recent
  ON public.territory_daily_gems (user_id, local_date DESC);

ALTER TABLE public.territory_daily_gems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.territory_daily_gems FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.territory_daily_gems FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.territory_daily_gems TO authenticated;

DROP POLICY IF EXISTS territory_daily_gems_select_own ON public.territory_daily_gems;
CREATE POLICY territory_daily_gems_select_own
  ON public.territory_daily_gems
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.get_territory_gem(
  p_lat double precision,
  p_lon double precision,
  p_radius_km double precision,
  p_local_date date,
  p_day_start timestamptz,
  p_now timestamptz DEFAULT now(),
  p_reveal boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lat numeric;
  v_lon numeric;
  v_cell text;
  v_radius smallint;
  v_origin geography;
  v_row public.territory_daily_gems%ROWTYPE;
  v_event uuid;
  v_score integer;
BEGIN
  IF v_uid IS NULL
     OR p_lat IS NULL OR p_lon IS NULL
     OR p_lat < -90 OR p_lat > 90
     OR p_lon < -180 OR p_lon > 180
     OR p_local_date IS NULL OR p_day_start IS NULL OR p_now IS NULL
     OR p_local_date < (p_now AT TIME ZONE 'UTC')::date - 2
     OR p_local_date > (p_now AT TIME ZONE 'UTC')::date + 2
     OR p_day_start < (p_local_date::timestamp - interval '14 hours')
     OR p_day_start > (p_local_date::timestamp + interval '36 hours') THEN
    RETURN jsonb_build_object('status', 'hidden', 'event_id', NULL, 'replaced', false, 'radius_km', NULL);
  END IF;

  v_lat := round(round(p_lat::numeric / 0.02, 0) * 0.02, 2);
  v_lon := round(round(p_lon::numeric / 0.02, 0) * 0.02, 2);
  v_cell :=
    CASE WHEN v_lat < 0 THEN '-' ELSE '' END || ltrim(to_char(abs(v_lat), '990.00'))
    || ':' ||
    CASE WHEN v_lon < 0 THEN '-' ELSE '' END || ltrim(to_char(abs(v_lon), '990.00'));

  SELECT v.km INTO v_radius
  FROM (VALUES (5), (20), (40), (80)) AS v(km)
  ORDER BY abs(v.km - COALESCE(p_radius_km, 20)), v.km
  LIMIT 1;

  v_origin := ST_SetSRID(ST_MakePoint(v_lon::double precision, v_lat::double precision), 4326)::geography;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_uid::text || '|' || p_local_date::text || '|' || v_cell || '|' || v_radius::text, 0)
  );

  SELECT * INTO v_row
  FROM public.territory_daily_gems
  WHERE user_id = v_uid
    AND local_date = p_local_date
    AND cell_key = v_cell
    AND radius_bucket = v_radius;

  IF v_row.id IS NOT NULL AND public.territory_gem_event_eligible(v_row.event_id, v_origin, v_radius, p_day_start, p_now) THEN
    IF p_reveal AND v_row.revealed_at IS NULL THEN
      UPDATE public.territory_daily_gems
      SET revealed_at = p_now
      WHERE id = v_row.id
      RETURNING * INTO v_row;
    END IF;
    RETURN jsonb_build_object(
      'status', CASE WHEN v_row.revealed_at IS NULL THEN 'sealed' ELSE 'revealed' END,
      'event_id', v_row.event_id,
      'replaced', v_row.replaced_from_event_id IS NOT NULL,
      'radius_km', v_radius
    );
  END IF;

  IF v_row.id IS NOT NULL AND v_row.replaced_from_event_id IS NOT NULL THEN
    RETURN jsonb_build_object('status', 'hidden', 'event_id', NULL, 'replaced', true, 'radius_km', v_radius);
  END IF;

  SELECT picked.id, picked.score
  INTO v_event, v_score
  FROM public.territory_gem_candidates(
    v_uid, v_origin, v_radius, v_cell, p_local_date, p_day_start, p_now,
    CASE WHEN v_row.id IS NULL THEN NULL ELSE v_row.event_id END
  ) AS picked
  ORDER BY picked.score DESC, picked.tiebreak ASC, picked.id ASC
  LIMIT 1;

  IF v_event IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'hidden',
      'event_id', NULL,
      'replaced', v_row.replaced_from_event_id IS NOT NULL,
      'radius_km', v_radius
    );
  END IF;

  IF v_row.id IS NULL THEN
    INSERT INTO public.territory_daily_gems (
      user_id, local_date, cell_key, radius_bucket, event_id, revealed_at
    ) VALUES (
      v_uid, p_local_date, v_cell, v_radius, v_event,
      CASE WHEN p_reveal THEN p_now ELSE NULL END
    )
    ON CONFLICT (user_id, local_date, cell_key, radius_bucket) DO NOTHING
    RETURNING * INTO v_row;

    IF v_row.id IS NULL THEN
      SELECT * INTO v_row
      FROM public.territory_daily_gems
      WHERE user_id = v_uid
        AND local_date = p_local_date
        AND cell_key = v_cell
        AND radius_bucket = v_radius;
    END IF;
  ELSE
    UPDATE public.territory_daily_gems
    SET event_id = v_event,
        replaced_from_event_id = v_row.event_id,
        revealed_at = CASE WHEN p_reveal THEN p_now ELSE NULL END
    WHERE id = v_row.id
    RETURNING * INTO v_row;
  END IF;

  RETURN jsonb_build_object(
    'status', CASE WHEN v_row.revealed_at IS NULL THEN 'sealed' ELSE 'revealed' END,
    'event_id', v_row.event_id,
    'replaced', v_row.replaced_from_event_id IS NOT NULL,
    'radius_km', v_radius
  );
END;
$$;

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
      AND e.visibility = 'public'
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
    )::integer AS score,
    hashtextextended(p_cell_key || '|' || p_local_date::text || '|' || e.id::text, 0) AS tiebreak
  FROM public.events e
  LEFT JOIN public.event_category ec ON ec.id = e.category
  WHERE e.status = 'published'
    AND e.visibility = 'public'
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

REVOKE ALL ON FUNCTION public.territory_gem_event_eligible(uuid, geography, smallint, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.territory_gem_candidates(uuid, geography, smallint, text, date, timestamptz, timestamptz, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_territory_gem(double precision, double precision, double precision, date, timestamptz, timestamptz, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_territory_gem(double precision, double precision, double precision, date, timestamptz, timestamptz, boolean) TO authenticated;

COMMENT ON FUNCTION public.get_territory_gem(double precision, double precision, double precision, date, timestamptz, timestamptz, boolean) IS
  'Idempotent daily gem. Weights match scoreTerritoryGem: rare category 40, insolite 25, published within 7 days 20, distance up to -40, saved -30.';

COMMIT;
