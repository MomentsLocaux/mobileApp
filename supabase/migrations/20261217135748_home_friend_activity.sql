-- HOME-FRIENDS-001. Friends only, never expose identities behind private saves.
CREATE SCHEMA IF NOT EXISTS home_internal;
REVOKE ALL ON SCHEMA home_internal FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA home_internal TO authenticated;

CREATE FUNCTION home_internal.friend_activity(p_events uuid[], p_authors uuid[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH viewer AS MATERIALIZED (
    SELECT auth.uid() AS id WHERE auth.uid() IS NOT NULL AND public.is_profile_active(auth.uid())
  ), friends AS MATERIALIZED (
    SELECT DISTINCT f.following AS id
    FROM viewer v JOIN public.follows f ON f.follower = v.id
    JOIN public.follows r ON r.follower = f.following AND r.following = v.id
    WHERE f.following <> v.id AND public.is_profile_active(f.following)
      AND NOT public.users_blocked_either_way(v.id, f.following)
  ), requested AS MATERIALIZED (
    SELECT DISTINCT unnest(p_events[1:144]) AS id
  ), interactions AS (
    SELECT l.event_id, l.user_id, l.created_at, true AS liked
    FROM public.event_likes l JOIN requested e ON e.id = l.event_id
    JOIN friends f ON f.id = l.user_id
    UNION ALL
    SELECT s.event_id, s.profile_id, s.created_at, false
    FROM public.favorites s JOIN requested e ON e.id = s.event_id
    JOIN friends f ON f.id = s.profile_id
  ), visible AS MATERIALIZED (
    SELECT e.id FROM public.events e
    JOIN (SELECT DISTINCT event_id FROM interactions) i ON i.event_id = e.id
    WHERE e.status = 'published' AND e.visibility = 'public' AND public.can_view_event(e.id)
  ), ranked AS (
    SELECT i.*, row_number() OVER (PARTITION BY i.event_id, i.liked ORDER BY i.created_at DESC, i.user_id) AS rn
    FROM interactions i JOIN visible e ON e.id = i.event_id
  ), signals AS (
    SELECT r.event_id, count(DISTINCT r.user_id) FILTER (WHERE NOT r.liked) AS saves,
      count(DISTINCT r.user_id) FILTER (WHERE r.liked) AS likes,
      max(r.created_at) >= now() - interval '7 days' AS recent,
      jsonb_agg(jsonb_build_object('name', p.display_name, 'avatar', p.avatar_url)
        ORDER BY r.rn) FILTER (WHERE r.liked AND r.rn <= 2) AS people
    FROM ranked r LEFT JOIN public.profiles p ON p.id = r.user_id AND r.liked AND r.rn <= 2
    GROUP BY r.event_id
  )
  SELECT jsonb_build_object(
    'authors', coalesce((SELECT jsonb_agg(id) FROM friends WHERE id = ANY(p_authors[1:12])), '[]'),
    'events', coalesce((SELECT jsonb_agg(to_jsonb(s)) FROM signals s), '[]')
  )
$$;
REVOKE ALL ON FUNCTION home_internal.friend_activity(uuid[],uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION home_internal.friend_activity(uuid[],uuid[]) TO authenticated;

CREATE FUNCTION public.home_friend_activity(p_events uuid[], p_authors uuid[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$ SELECT home_internal.friend_activity(p_events, p_authors) $$;
REVOKE ALL ON FUNCTION public.home_friend_activity(uuid[],uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.home_friend_activity(uuid[],uuid[]) TO authenticated;
