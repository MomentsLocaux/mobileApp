-- SOCIAL-MENTIONS-001. The message remains plain text for older clients.
ALTER TABLE public.event_comments ADD COLUMN mentions jsonb NOT NULL DEFAULT '[]'::jsonb
  CHECK (jsonb_typeof(mentions) = 'array' AND jsonb_array_length(mentions) <= 5);

-- Never exposed to clients. Retain the delivery key across edits/removal/reinsertion.
CREATE TABLE public.comment_mention_deliveries (
  comment_id uuid NOT NULL REFERENCES public.event_comments(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (comment_id, recipient_id)
);
CREATE INDEX comment_mention_recipient_idx ON public.comment_mention_deliveries(recipient_id);
ALTER TABLE public.comment_mention_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.comment_mention_deliveries FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.search_mention_friends(p_query text DEFAULT '')
RETURNS TABLE(id uuid, display_name text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p.id, btrim(p.display_name)::text, p.avatar_url::text
  FROM public.follows f
  JOIN public.follows r ON r.following = f.follower AND r.follower = f.following
  JOIN public.profiles p ON p.id = f.following
  WHERE f.follower = (SELECT auth.uid()) AND p.id <> f.follower
    AND char_length(btrim(p.display_name)) BETWEEN 1 AND 120
    AND strpos(lower(p.display_name), lower(left(btrim(p_query), 120))) > 0
    AND NOT EXISTS (SELECT 1 FROM public.user_blocks b
      WHERE (b.blocker_id = f.follower AND b.blocked_id = p.id)
         OR (b.blocker_id = p.id AND b.blocked_id = f.follower))
  ORDER BY lower(p.display_name), p.id LIMIT 6
$$;
REVOKE ALL ON FUNCTION public.search_mention_friends(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_mention_friends(text) TO authenticated;

CREATE FUNCTION public.validate_comment_mentions() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  item jsonb;
  recipient uuid;
  label text;
  pos integer;
  last_end integer := 0;
  clean jsonb := '[]'::jsonb;
  me uuid := auth.uid();
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.message IS NOT DISTINCT FROM OLD.message AND NEW.mentions = OLD.mentions
       AND NEW.event_id = OLD.event_id AND NEW.author_id = OLD.author_id
       AND NEW.album_post_id IS NOT DISTINCT FROM OLD.album_post_id
       AND NEW.parent_comment_id IS NOT DISTINCT FROM OLD.parent_comment_id THEN RETURN NEW; END IF;
  END IF;
  IF NEW.mentions = '[]'::jsonb THEN RETURN NEW; END IF;
  IF me IS DISTINCT FROM NEW.author_id OR me IS NULL OR jsonb_array_length(NEW.mentions) > 5
    OR NOT EXISTS (SELECT 1 FROM public.events e WHERE e.id = NEW.event_id
      AND e.status = 'published' AND e.visibility = 'public')
    OR (NEW.album_post_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.event_album_posts p WHERE p.id = NEW.album_post_id
        AND p.event_id = NEW.event_id AND p.status = 'published'))
    OR (NEW.parent_comment_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.event_comments c WHERE c.id = NEW.parent_comment_id AND c.event_id = NEW.event_id
        AND c.parent_comment_id IS NULL AND c.album_post_id IS NULL))
  THEN RAISE EXCEPTION 'Mentions indisponibles pour ce commentaire.'; END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(NEW.mentions) LOOP
    recipient := (item->>'id')::uuid;
    pos := (item->>'start')::integer;
    SELECT btrim(p.display_name) INTO label FROM public.profiles p
      WHERE p.id = recipient AND p.id <> me
        AND EXISTS (SELECT 1 FROM public.follows WHERE follower = me AND following = recipient)
        AND EXISTS (SELECT 1 FROM public.follows WHERE follower = recipient AND following = me)
        AND NOT EXISTS (SELECT 1 FROM public.user_blocks b
          WHERE (b.blocker_id = me AND b.blocked_id = recipient)
             OR (b.blocker_id = recipient AND b.blocked_id = me));
    IF label IS NULL OR char_length(label) NOT BETWEEN 1 AND 120 OR pos IS NULL
      OR pos < last_end OR pos >= char_length(NEW.message)
      OR substring(NEW.message FROM pos + 1 FOR char_length(label) + 1) <> '@' || label
      OR (pos > 0 AND substring(NEW.message FROM pos FOR 1) ~ '[[:alnum:]_@]')
      OR substring(NEW.message FROM pos + char_length(label) + 2 FOR 1) ~ '[[:alnum:]_]'
    THEN
      -- A legacy editor can change the text without sending updated ranges.
      IF TG_OP = 'UPDATE' AND NEW.mentions = OLD.mentions THEN
        NEW.mentions := '[]'::jsonb;
        RETURN NEW;
      END IF;
      RAISE EXCEPTION 'Mention indisponible. Retire-la ou sélectionne ton ami à nouveau.';
    END IF;
    last_end := pos + char_length(label) + 1;
    clean := clean || jsonb_build_array(jsonb_build_object('id', recipient, 'name', label, 'start', pos));
  END LOOP;
  NEW.mentions := clean;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_comment_mentions() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER validate_comment_mentions BEFORE INSERT OR UPDATE ON public.event_comments
FOR EACH ROW EXECUTE FUNCTION public.validate_comment_mentions();

CREATE FUNCTION public.notify_comment_mentions() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  recipient uuid;
  sender text;
  event_title text;
  post_key text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.mentions = OLD.mentions THEN RETURN NEW; END IF;
  SELECT left(display_name, 80) INTO sender FROM public.profiles WHERE id = NEW.author_id;
  SELECT left(title, 120) INTO event_title FROM public.events WHERE id = NEW.event_id;
  IF NEW.album_post_id IS NOT NULL THEN
    SELECT CASE WHEN p.source = 'official_import' THEN 'official:' || NEW.event_id::text
      ELSE 'submission:' || s.id::text END INTO post_key
    FROM public.event_album_posts p LEFT JOIN public.event_media_submissions s
      ON s.album_post_id = p.id AND s.status = 'approved' AND s.event_id = NEW.event_id
    WHERE p.id = NEW.album_post_id LIMIT 1;
    IF post_key IS NULL THEN RETURN NEW; END IF;
  END IF;
  FOR recipient IN SELECT DISTINCT (value->>'id')::uuid FROM jsonb_array_elements(NEW.mentions) LOOP
    INSERT INTO public.comment_mention_deliveries VALUES (NEW.id, recipient) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      PERFORM public.deliver_user_notification(recipient, 'social_mention',
        coalesce(sender, 'Un ami') || ' te mentionne dans un commentaire',
        event_title, jsonb_strip_nulls(jsonb_build_object('eventId', NEW.event_id,
          'commentId', NEW.id, 'parentId', NEW.parent_comment_id, 'postId', post_key,
          'authorId', NEW.author_id)), 'social');
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_comment_mentions() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER notify_comment_mentions AFTER INSERT OR UPDATE OF mentions ON public.event_comments
FOR EACH ROW WHEN (NEW.mentions <> '[]'::jsonb) EXECUTE FUNCTION public.notify_comment_mentions();
