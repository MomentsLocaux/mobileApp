-- ALBUM-001 / lot 2 — schéma fonctionnel album
-- DO NOT APPLY remotely without human validation.
-- Historical strategy (measured on PRD read-only 2026-12-01):
--   event_media ≈ 2 rows, approved submissions ≈ 1, events with cover ≈ 109k
-- → adapter virtuel pour médias officiels / covers
-- → matérialisation idempotente uniquement des contributions approuvées

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.event_album_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  source text NOT NULL CHECK (source IN ('official_import', 'organizer', 'community')),
  caption text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending', 'published', 'rejected', 'deleted')),
  media_count integer NOT NULL DEFAULT 0 CHECK (media_count >= 0),
  visible_media_count integer NOT NULL DEFAULT 0 CHECK (visible_media_count >= 0),
  comment_count integer NOT NULL DEFAULT 0 CHECK (comment_count >= 0),
  reaction_love_count integer NOT NULL DEFAULT 0 CHECK (reaction_love_count >= 0),
  reaction_applause_count integer NOT NULL DEFAULT 0 CHECK (reaction_applause_count >= 0),
  reaction_fire_count integer NOT NULL DEFAULT 0 CHECK (reaction_fire_count >= 0),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT event_album_posts_caption_len CHECK (caption IS NULL OR char_length(caption) <= 1000)
);

CREATE INDEX IF NOT EXISTS idx_event_album_posts_event_published
  ON public.event_album_posts (event_id, published_at DESC, id DESC)
  WHERE status = 'published' AND visible_media_count > 0;

CREATE INDEX IF NOT EXISTS idx_event_album_posts_author
  ON public.event_album_posts (author_id, created_at DESC);

ALTER TABLE public.event_media
  ADD COLUMN IF NOT EXISTS album_post_id uuid REFERENCES public.event_album_posts(id) ON DELETE SET NULL;

ALTER TABLE public.event_media_submissions
  ADD COLUMN IF NOT EXISTS album_post_id uuid REFERENCES public.event_album_posts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sort_order smallint NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_event_media_submissions_album_post_sort
  ON public.event_media_submissions (album_post_id, sort_order)
  WHERE album_post_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.event_album_post_reactions (
  post_id uuid NOT NULL REFERENCES public.event_album_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (reaction IN ('love', 'applause', 'fire')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_album_post_reactions_post
  ON public.event_album_post_reactions (post_id, reaction);

ALTER TABLE public.event_comments
  ADD COLUMN IF NOT EXISTS album_post_id uuid REFERENCES public.event_album_posts(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_event_comments_album_post
  ON public.event_comments (album_post_id, created_at DESC)
  WHERE album_post_id IS NOT NULL;

-- Event-level reviews remain unique per author when rating is set and post target is null.
-- Skip the constraint when historical duplicates already exist; do not delete them.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.event_comments
    WHERE parent_comment_id IS NULL
      AND rating IS NOT NULL
      AND album_post_id IS NULL
    GROUP BY event_id, author_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE NOTICE 'album: unique review index skipped, duplicate event reviews already exist';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS idx_event_comments_unique_review
      ON public.event_comments (event_id, author_id)
      WHERE parent_comment_id IS NULL
        AND rating IS NOT NULL
        AND album_post_id IS NULL;
  END IF;
END $$;

-- Target integrity: replies share the same album_post_id as their parent.
CREATE OR REPLACE FUNCTION public.enforce_event_comment_album_target()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent_post uuid;
  parent_rating smallint;
BEGIN
  IF NEW.album_post_id IS NOT NULL AND NEW.rating IS NOT NULL THEN
    RAISE EXCEPTION 'album post comments cannot carry an event rating';
  END IF;

  IF NEW.parent_comment_id IS NOT NULL THEN
    SELECT album_post_id, rating
      INTO parent_post, parent_rating
    FROM public.event_comments
    WHERE id = NEW.parent_comment_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'parent comment not found';
    END IF;

    IF parent_post IS DISTINCT FROM NEW.album_post_id THEN
      RAISE EXCEPTION 'reply target must match parent album_post_id';
    END IF;

    IF NEW.album_post_id IS NOT NULL AND NEW.rating IS NOT NULL THEN
      RAISE EXCEPTION 'album post replies cannot carry an event rating';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_event_comment_album_target() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_event_comments_album_target ON public.event_comments;
CREATE TRIGGER trg_event_comments_album_target
  BEFORE INSERT OR UPDATE ON public.event_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_event_comment_album_target();

-- Keep events.comments_count / rating_* scoped to event-level comments only.
CREATE OR REPLACE FUNCTION public.update_event_comment_stats()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_event uuid;
  old_is_event boolean;
  new_is_event boolean;
BEGIN
  PERFORM set_config('app.event_stats_update', 'on', true);

  IF TG_OP = 'INSERT' THEN
    new_is_event := NEW.album_post_id IS NULL;
    IF new_is_event THEN
      UPDATE public.events
      SET
        comments_count = comments_count + 1,
        rating_count = rating_count + CASE WHEN NEW.rating IS NOT NULL THEN 1 ELSE 0 END,
        rating_avg = CASE
          WHEN NEW.rating IS NULL THEN rating_avg
          WHEN rating_count = 0 THEN NEW.rating
          ELSE ROUND(((rating_avg * rating_count) + NEW.rating)::numeric / (rating_count + 1), 2)
        END
      WHERE id = NEW.event_id;
    ELSIF NEW.album_post_id IS NOT NULL THEN
      UPDATE public.event_album_posts
      SET comment_count = comment_count + 1, updated_at = now()
      WHERE id = NEW.album_post_id;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    old_is_event := OLD.album_post_id IS NULL;
    new_is_event := NEW.album_post_id IS NULL;
    IF old_is_event AND new_is_event AND (OLD.rating IS DISTINCT FROM NEW.rating) THEN
      UPDATE public.events
      SET
        rating_count = (
          SELECT COUNT(*)
          FROM public.event_comments
          WHERE event_id = NEW.event_id
            AND album_post_id IS NULL
            AND rating IS NOT NULL
        ),
        rating_avg = COALESCE(
          (
            SELECT ROUND(AVG(rating)::numeric, 2)
            FROM public.event_comments
            WHERE event_id = NEW.event_id
              AND album_post_id IS NULL
              AND rating IS NOT NULL
          ),
          0
        )
      WHERE id = NEW.event_id;
    END IF;
    IF OLD.album_post_id IS DISTINCT FROM NEW.album_post_id THEN
      IF OLD.album_post_id IS NOT NULL THEN
        UPDATE public.event_album_posts
        SET comment_count = GREATEST(comment_count - 1, 0), updated_at = now()
        WHERE id = OLD.album_post_id;
      END IF;
      IF NEW.album_post_id IS NOT NULL THEN
        UPDATE public.event_album_posts
        SET comment_count = comment_count + 1, updated_at = now()
        WHERE id = NEW.album_post_id;
      END IF;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    old_is_event := OLD.album_post_id IS NULL;
    IF old_is_event THEN
      UPDATE public.events
      SET
        comments_count = GREATEST(comments_count - 1, 0),
        rating_count = (
          SELECT COUNT(*)
          FROM public.event_comments
          WHERE event_id = OLD.event_id
            AND album_post_id IS NULL
            AND rating IS NOT NULL
        ),
        rating_avg = COALESCE(
          (
            SELECT ROUND(AVG(rating)::numeric, 2)
            FROM public.event_comments
            WHERE event_id = OLD.event_id
              AND album_post_id IS NULL
              AND rating IS NOT NULL
          ),
          0
        )
      WHERE id = OLD.event_id;
    ELSIF OLD.album_post_id IS NOT NULL THEN
      UPDATE public.event_album_posts
      SET comment_count = GREATEST(comment_count - 1, 0), updated_at = now()
      WHERE id = OLD.album_post_id;
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- Moderation rollup: publication visibility follows approved media only.
CREATE OR REPLACE FUNCTION public.refresh_album_post_media_rollup(p_post_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total integer;
  v_visible integer;
  v_pending integer;
  v_approved integer;
  v_rejected integer;
  v_status text;
BEGIN
  SELECT
    COUNT(*)::integer,
    COUNT(*) FILTER (WHERE status = 'approved')::integer,
    COUNT(*) FILTER (WHERE status = 'pending')::integer,
    COUNT(*) FILTER (WHERE status = 'rejected')::integer
  INTO v_total, v_approved, v_pending, v_rejected
  FROM public.event_media_submissions
  WHERE album_post_id = p_post_id;

  -- Official media linked without submission status counts as visible.
  SELECT
    v_total + COUNT(*)::integer,
    v_approved + COUNT(*)::integer
  INTO v_total, v_approved
  FROM public.event_media
  WHERE album_post_id = p_post_id;

  v_visible := v_approved;

  SELECT status INTO v_status FROM public.event_album_posts WHERE id = p_post_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_status = 'deleted' THEN
    UPDATE public.event_album_posts
    SET media_count = v_total, visible_media_count = 0, updated_at = now()
    WHERE id = p_post_id;
    RETURN;
  END IF;

  IF v_approved > 0 AND v_pending = 0 THEN
    UPDATE public.event_album_posts
    SET
      media_count = v_total,
      visible_media_count = v_visible,
      status = 'published',
      published_at = COALESCE(published_at, now()),
      updated_at = now()
    WHERE id = p_post_id;
  ELSIF v_pending > 0 THEN
    UPDATE public.event_album_posts
    SET
      media_count = v_total,
      visible_media_count = 0,
      status = 'pending',
      updated_at = now()
    WHERE id = p_post_id;
  ELSIF v_total > 0 AND v_approved = 0 THEN
    UPDATE public.event_album_posts
    SET
      media_count = v_total,
      visible_media_count = 0,
      status = 'rejected',
      updated_at = now()
    WHERE id = p_post_id;
  ELSE
    UPDATE public.event_album_posts
    SET
      media_count = v_total,
      visible_media_count = 0,
      status = CASE WHEN v_status = 'draft' THEN 'draft' ELSE 'pending' END,
      updated_at = now()
    WHERE id = p_post_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_refresh_album_post_from_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.album_post_id IS NOT NULL THEN
      PERFORM public.refresh_album_post_media_rollup(OLD.album_post_id);
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.album_post_id IS NOT NULL THEN
    PERFORM public.refresh_album_post_media_rollup(NEW.album_post_id);
  END IF;
  IF TG_OP = 'UPDATE'
     AND OLD.album_post_id IS DISTINCT FROM NEW.album_post_id
     AND OLD.album_post_id IS NOT NULL THEN
    PERFORM public.refresh_album_post_media_rollup(OLD.album_post_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_event_media_submissions_album_rollup ON public.event_media_submissions;
CREATE TRIGGER trg_event_media_submissions_album_rollup
  AFTER INSERT OR UPDATE OF status, album_post_id OR DELETE
  ON public.event_media_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_refresh_album_post_from_submission();

-- Atomic reaction upsert/toggle
CREATE OR REPLACE FUNCTION public.set_album_post_reaction(
  p_post_id uuid,
  p_reaction text DEFAULT NULL
)
RETURNS TABLE (
  reaction text,
  love_count integer,
  applause_count integer,
  fire_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  previous text;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;
  IF p_reaction IS NOT NULL AND p_reaction NOT IN ('love', 'applause', 'fire') THEN
    RAISE EXCEPTION 'invalid reaction';
  END IF;

  SELECT r.reaction INTO previous
  FROM public.event_album_post_reactions r
  WHERE r.post_id = p_post_id AND r.user_id = uid
  FOR UPDATE;

  IF p_reaction IS NULL THEN
    DELETE FROM public.event_album_post_reactions
    WHERE post_id = p_post_id AND user_id = uid;
  ELSIF previous IS NULL THEN
    INSERT INTO public.event_album_post_reactions (post_id, user_id, reaction)
    VALUES (p_post_id, uid, p_reaction);
  ELSIF previous = p_reaction THEN
    DELETE FROM public.event_album_post_reactions
    WHERE post_id = p_post_id AND user_id = uid;
    p_reaction := NULL;
  ELSE
    UPDATE public.event_album_post_reactions
    SET reaction = p_reaction, updated_at = now()
    WHERE post_id = p_post_id AND user_id = uid;
  END IF;

  UPDATE public.event_album_posts p
  SET
    reaction_love_count = (
      SELECT COUNT(*) FROM public.event_album_post_reactions x
      WHERE x.post_id = p_post_id AND x.reaction = 'love'
    ),
    reaction_applause_count = (
      SELECT COUNT(*) FROM public.event_album_post_reactions x
      WHERE x.post_id = p_post_id AND x.reaction = 'applause'
    ),
    reaction_fire_count = (
      SELECT COUNT(*) FROM public.event_album_post_reactions x
      WHERE x.post_id = p_post_id AND x.reaction = 'fire'
    ),
    updated_at = now()
  WHERE p.id = p_post_id;

  RETURN QUERY
  SELECT
    p_reaction,
    p.reaction_love_count,
    p.reaction_applause_count,
    p.reaction_fire_count
  FROM public.event_album_posts p
  WHERE p.id = p_post_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_event_comment_stats() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_album_post_media_rollup(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_refresh_album_post_from_submission() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_album_post_reaction(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_album_post_reaction(uuid, text) TO authenticated;

GRANT SELECT ON TABLE public.event_album_posts TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.event_album_posts TO authenticated;
GRANT SELECT ON TABLE public.event_album_post_reactions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.event_album_post_reactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_album_posts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_album_post_reactions TO service_role;

ALTER TABLE public.event_album_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_album_post_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS event_album_posts_select_public ON public.event_album_posts;
CREATE POLICY event_album_posts_select_public
  ON public.event_album_posts
  FOR SELECT
  TO anon, authenticated
  USING (
    (status = 'published' AND visible_media_count > 0)
    OR author_id = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS event_album_posts_insert_author ON public.event_album_posts;
CREATE POLICY event_album_posts_insert_author
  ON public.event_album_posts
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = author_id);

DROP POLICY IF EXISTS event_album_posts_update_author ON public.event_album_posts;
CREATE POLICY event_album_posts_update_author
  ON public.event_album_posts
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = author_id)
  WITH CHECK ((SELECT auth.uid()) = author_id);

DROP POLICY IF EXISTS event_album_post_reactions_select ON public.event_album_post_reactions;
CREATE POLICY event_album_post_reactions_select
  ON public.event_album_post_reactions
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.event_album_posts p
      WHERE p.id = post_id
        AND (
          (p.status = 'published' AND p.visible_media_count > 0)
          OR p.author_id = (SELECT auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS event_album_post_reactions_write_own ON public.event_album_post_reactions;
CREATE POLICY event_album_post_reactions_write_own
  ON public.event_album_post_reactions
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Private bucket for new moderated album uploads (historical event-media stays public).
INSERT INTO storage.buckets (id, name, public)
VALUES ('event-album-media', 'event-album-media', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS event_album_media_select_owner ON storage.objects;
CREATE POLICY event_album_media_select_owner
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'event-album-media'
    AND owner = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS event_album_media_insert_owner ON storage.objects;
CREATE POLICY event_album_media_insert_owner
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'event-album-media'
    AND owner = (SELECT auth.uid())
    AND split_part(name, '/', 1) = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS event_album_media_delete_owner ON storage.objects;
CREATE POLICY event_album_media_delete_owner
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'event-album-media'
    AND owner = (SELECT auth.uid())
  );

COMMIT;
