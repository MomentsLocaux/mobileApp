-- ALBUM-001 / lot 4 — notifications album (stub isolé)
-- DO NOT APPLY remotely without human validation.
-- Kept separate because live notification enums/triggers may diverge per environment.
-- This migration only documents intended types; concrete enum ALTER must be validated
-- against the live notification_type / deliver_user_notification definitions before apply.

BEGIN;

-- Intended notification types (do not invent enum values blindly):
--   album_post_reaction
--   album_post_comment
--   album_post_approved
-- Enable only after confirming enum compatibility in the target environment.

COMMENT ON TABLE public.event_album_posts IS
  'Album publications. Notification types album_post_reaction / album_post_comment / album_post_approved pending enum validation.';

COMMIT;
