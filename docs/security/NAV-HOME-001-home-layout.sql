-- NAV-HOME-001 · Proposition pour revue Supabase Security Architect.
-- Prérequis : 20260608_user_preferences_rls.sql. Validation humaine avant déploiement.
-- Les trois règles existantes limitent SELECT, INSERT et UPDATE à auth.uid() = user_id.
-- Aucun changement des autres préférences ni de leurs permissions.
begin;
alter table public.user_preferences enable row level security;
alter table public.user_preferences add column if not exists home_layout jsonb;
alter table public.user_preferences add constraint user_preferences_home_layout_valid check (
  home_layout is null or coalesce(
    jsonb_typeof(home_layout) = 'object'
    and jsonb_typeof(home_layout->'version') = 'number'
    and jsonb_typeof(home_layout->'updatedAt') = 'number'
    and jsonb_typeof(home_layout->'order') = 'array'
    and jsonb_typeof(home_layout->'custom') = 'boolean'
    and jsonb_typeof(home_layout->'base') = 'string', false)
);
commit;
