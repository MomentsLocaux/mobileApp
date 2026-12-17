-- SOCIAL-MENTIONS-001. Commit the enum value before the trigger can use it.
ALTER TYPE public.notification_type_mod_enum ADD VALUE IF NOT EXISTS 'social_mention';
