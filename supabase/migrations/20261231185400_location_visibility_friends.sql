-- Location visibility: add mutual friends (suivi réciproque).
-- Values: nobody | friends | followers | public
--
-- DO NOT apply without human validation (AGENTS.md). Apply DEV first, then UAT.
-- This does not create live map presence. It only widens who may read home_location.

BEGIN;

ALTER TABLE public.user_preferences
  DROP CONSTRAINT IF EXISTS user_preferences_location_visibility_check;

ALTER TABLE public.user_preferences
  ADD CONSTRAINT user_preferences_location_visibility_check
  CHECK (location_visibility IN ('nobody', 'friends', 'followers', 'public'));

COMMENT ON COLUMN public.user_preferences.location_visibility IS
  'Social visibility of home_location: nobody (default), friends (mutual follow), followers, or public (authenticated). Nearby alerts still use home_location for the owner.';

CREATE OR REPLACE FUNCTION public.get_home_location_coords(p_user_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id uuid := COALESCE(p_user_id, auth.uid());
  v_role text := auth.role();
  v_lat double precision;
  v_lon double precision;
  v_visibility text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authenticated user required' USING ERRCODE = '42501';
  END IF;

  SELECT
    ST_Y(up.home_location::geometry),
    ST_X(up.home_location::geometry),
    COALESCE(up.location_visibility, 'nobody')
  INTO v_lat, v_lon, v_visibility
  FROM public.user_preferences up
  WHERE up.user_id = v_user_id
    AND up.home_location IS NOT NULL;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_role IS NOT DISTINCT FROM 'service_role' OR auth.uid() IS NOT DISTINCT FROM v_user_id THEN
    RETURN jsonb_build_object('lat', v_lat, 'lon', v_lon);
  END IF;

  IF v_visibility = 'public' AND auth.uid() IS NOT NULL THEN
    RETURN jsonb_build_object('lat', v_lat, 'lon', v_lon);
  END IF;

  IF v_visibility = 'followers'
     AND auth.uid() IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.follows f
       WHERE f.follower = auth.uid()
         AND f.following = v_user_id
     )
  THEN
    RETURN jsonb_build_object('lat', v_lat, 'lon', v_lon);
  END IF;

  IF v_visibility = 'friends'
     AND auth.uid() IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.follows f
       WHERE f.follower = auth.uid()
         AND f.following = v_user_id
     )
     AND EXISTS (
       SELECT 1
       FROM public.follows f
       WHERE f.follower = v_user_id
         AND f.following = auth.uid()
     )
  THEN
    RETURN jsonb_build_object('lat', v_lat, 'lon', v_lon);
  END IF;

  RAISE EXCEPTION 'cannot read home location for another user' USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.get_home_location_coords(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_home_location_coords(uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
