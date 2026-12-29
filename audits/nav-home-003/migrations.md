# NAV-HOME-003 · Vérification Supabase du 29 décembre 2026

## Suivi du déploiement NAV-HOME-001

Après validation humaine, [NAV-HOME-001](../../docs/security/NAV-HOME-001-home-layout.sql) a été appliqué au projet lié sous la version `20261229154709_nav_home_001_home_layout`. Le script source se trouve dans `docs/security`. La comparaison ci-dessous décrit l’état avant ce déploiement.

La colonne `public.user_preferences.home_layout` est présente en JSONB et sa contrainte est validée. Les 22 lignes existantes sont conservées. Les politiques de lecture, insertion et mise à jour restent limitées au propriétaire. Sur une table temporaire reproduisant les contraintes, le test a accepté une disposition valide, refusé une disposition invalide et restitué le nouvel ordre après mise à jour conditionnelle. La synchronisation sur deux appareils reste à tester.

## Suivi ALBUM-001 et SCRUM-104 après validation humaine

- **Album**. Une seule soumission approuvée du 14 décembre était sans rattachement. Création de la publication communautaire avec son identifiant historique, son auteur, son événement et sa date d’origine. La soumission n’avait aucune mention « J’aime » à reprendre. Après correction ciblée, une photo visible sur la publication et zéro soumission approuvée sans lien. Le traitement historique global n’a pas été relancé.
- **Lumia**. Migration distante `20261229155020_lumia_doc_rag_pgvector` à partir de [SCRUM-104](../../supabase/migrations/20260824_lumia_doc_rag_pgvector.sql). Les privilèges sur la table et la fonction sont explicitement retirés aux rôles mobiles `anon` et `authenticated` en complément du script local. RLS activée et index HNSW valide. Import de 53 fragments issus des 16 guides de `rag-chunks.json` avec les vecteurs existants de 1 536 dimensions. En utilisant le rôle de service, chaque vecteur a retrouvé son fragment en premier résultat. Ce test ne mesure pas la pertinence des réponses du chat à de nouvelles questions.

## Points du contrôle initial

- **Doublon local**. Le fichier non suivi `20261223110357_rel02_event_review 2.sql` est identique octet pour octet au fichier suivi. Cette version est déjà inscrite dans le registre distant. Aucun des fichiers n’a été supprimé.
- **Défis locaux**. Le widget utilisait uniquement une suggestion calculée dans l’application. Les cinq missions en base ont leur propre mécanisme et sont conservées.

## Rapprochement

133 fichiers SQL suivis directement dans `supabase/migrations`, hors archives, et 203 entrées distantes, dont 201 avec du SQL enregistré. Les 10 derniers fichiers locaux, depuis le 15 décembre, correspondent par version et nom. Aucun fichier local plus récent que la dernière version distante `20261223110357`.

16 entrées concordent par nom et version. 80 ont le même nom sous une autre version. Sur les 37 restantes, 3 présentent un SQL similaire après normalisation. Pour 34 fichiers, la vérification automatique ne conclut pas. Ne pas rejouer en bloc les versions divergentes.

La dernière colonne compare le texte SQL enregistré après retrait des commentaires de ligne, des espaces et des points-virgules. Cette comparaison fournit un indice de correspondance. Elle ne prouve ni l’équivalence fonctionnelle ni l’état actuel de chaque objet. Une colonne vide ne démontre pas qu’une migration est en attente.

| Fichier local sans extension | Correspondance | Version distante par nom | Version par SQL normalisé |
|---|---|---|---|
| `20260216_add_event_comment_replies` | À rapprocher |  |  |
| `20260216_add_event_qr_columns` | À rapprocher |  |  |
| `20260216_fix_event_media_submissions_insert_rls` | À rapprocher |  |  |
| `20260216_fix_favorites_rls` | À rapprocher |  |  |
| `20260216_fix_follows_insert_rls` | À rapprocher |  |  |
| `20260216_patch_event_media_urls_to_picsum` | À rapprocher |  |  |
| `20260216_patch_events_cover_urls_to_picsum` | À rapprocher |  |  |
| `20260217_add_get_event_views_counts` | À rapprocher |  |  |
| `20260602_tighten_sensitive_rls` | À rapprocher |  |  |
| `20260603_lock_event_lifecycle` | À rapprocher |  |  |
| `20260603_secure_event_access_rpc` | À rapprocher |  |  |
| `20260604_account_deletion_flow` | À rapprocher |  |  |
| `20260604_allow_event_media_counter_updates` | À rapprocher |  |  |
| `20260604_block_inactive_profile_writes` | À rapprocher |  |  |
| `20260604_fix_account_deletion_profile_anonymisation` | À rapprocher |  |  |
| `20260604_restore_event_creator_write_policies` | À rapprocher |  |  |
| `20260604_secure_media_storage_policies` | À rapprocher |  |  |
| `20260605_enable_rls_ingestion_tables` | Même nom | 20260605140611 | 20260605140611 |
| `20260605_enable_rls_remaining_tables` | Même nom | 20260605141804 | 20260605141804 |
| `20260605_secure_profiles_rls` | Même nom | 20260605142627 |  |
| `20260608_backfill_event_categories_and_document_icon` | Même nom | 20260608134516 | 20260608134516 |
| `20260608_home_location_rpc` | Même nom | 20260608081958 | 20260608081958 |
| `20260608_notifications_event_fanout` | Même nom | 20260608081228 | 20260608081228 |
| `20260608_notifications_event_soon_cron` | Même nom | 20260608083210 | 20260608083210 |
| `20260608_notifications_push_dispatch` | Même nom | 20260608080032 | 20260608080032 |
| `20260608_notifications_push_schema` | Même nom | 20260608075319 |  |
| `20260608_user_preferences_rls` | Même nom | 20260608082704 | 20260608082704 |
| `20260610_enable_postgis_for_home_location` | Même nom | 20260611072532 | 20260611072532 |
| `20260611_redistribute_test_event_dates` | Même nom | 20260611085002 |  |
| `20260710_discovery_domain_schema` | Même nom | 20260710141601 |  |
| `20260711_discovery_domain_rls` | À rapprocher |  |  |
| `20260712_discovery_notification_prefs` | Même nom | 20260710142622 |  |
| `20260713_discovery_scoring_rpc` | Même nom | 20260710143450 |  |
| `20260715_discovery_profile_jobs` | À rapprocher |  |  |
| `20260720_discovery_insights_job` | Même nom | 20260710150802 | 20260710150802 |
| `20260721_contest_results_notification_type` | Même nom | 20260721135649 | 20260721135649 |
| `20260721_contests_moderator_policies` | Même nom | 20260721130839 |  |
| `20260721_contests_schema_v1` | Même nom | 20260721131642 | 20260721131642 |
| `20260721_contests_storage_rewards_submit` | Même nom | 20260721132904 |  |
| `20260721_discovery_notifications` | Même nom | 20260710150811 | 20260710150811 |
| `20260721_moderation_target_contest` | Même nom | 20260721135411 | 20260721135411 |
| `20260722_discovery_outcome_matching` | Même nom | 20260710150825 | 20260710150825 |
| `20260722_lumo_economy_adr004_seed` | À rapprocher |  |  |
| `20260722_lumo_economy_rpc_hardening` | Même nom | 20260722085434 |  |
| `20260722_lumo_missions_and_event_boost` | À rapprocher |  |  |
| `20260722_notifications_delivery_hardening` | À rapprocher |  |  |
| `20260722_push_dispatch_multi_env` | Même nom | 20260721074627 | 20260721074627 |
| `20260723_activity_log_extend` | À rapprocher |  | 20260710150832 |
| `20260723_admin_todos` | Même nom | 20260723091418 | 20260723091418 |
| `20260724_device_push_tokens_upsert_rpc` | Même nom | 20260721135055 | 20260721135055 |
| `20260725_lumo_ambassadeur_local_status` | Même nom | 20260722091742 |  |
| `20260726_lumo_early_access_events` | Même nom | 20260722095007, 20260722095442 | 20260722095442 |
| `20260727_lumo_earned_boost_and_partner_pass` | Même nom | 20260722112909 | 20260722112909 |
| `20260728_admin_lumo_rpc_rls` | Même nom | 20260722131055 |  |
| `20260729_preference_center_budget_quiet_themes` | Même nom | 20260726143203 |  |
| `20260730_preference_center_push_enforcement` | Même nom | 20260726143654 |  |
| `20260731_discovery_eclaireur_entitlement_gate` | À rapprocher |  |  |
| `20260731_qa_test_catalog` | Même nom | 20260731094145 |  |
| `20260801_push_p0_live_proximity` | Même nom | 20260726151653 | 20260726151653 |
| `20260802_account_identity_adr007` | Même nom | 20260726165000 | 20260726165000 |
| `20260803_migrate_institutionnel_to_professionnel` | Même nom | 20260727122046 | 20260727122046 |
| `20260804_diffuseur_organizations` | Même nom | 20260727122113 | 20260727122113 |
| `20260805103555_community_photo_checkin_gate` | Version et nom | 20260805103555 | 20260805103555 |
| `20260805_diffuseur_pro_billing_stub` | Même nom | 20260727123429 | 20260727123429 |
| `20260806_onboarding_create_themes_connectors` | Même nom | 20260727143058 | 20260727143058 |
| `20260807_shop_v1_catalog_rayons` | Même nom | 20260727143933 | 20260727143933 |
| `20260808_shop_v1_effects_caps` | À rapprocher |  |  |
| `20260809_fix_events_select_public_anon_gamification` | Même nom | 20260728105516 |  |
| `20260810_list_event_engaged_by_following` | Même nom | 20260730141311 |  |
| `20260811_fix_security_invoker_gamification_views` | Même nom | 20260730072831 | 20260730072831 |
| `20260812_list_map_viewport_perf` | Même nom | 20260730080150 |  |
| `20260813_dev_map_vitality_backup` | Même nom | 20260730123844 |  |
| `20260813_list_map_viewport_engagement` | À rapprocher |  | 20260730123907 |
| `20260814_list_event_likers` | Même nom | 20260730142200 |  |
| `20260815_roadtrip_candidates_rpc` | Même nom | 20260805122808 | 20260805122808 |
| `20260816_events_location_sync` | Même nom | 20260805123119 | 20260805123119 |
| `20260817_roadtrip_persistence` | Même nom | 20260805123245 | 20260805123245 |
| `20260818_roadtrip_stops_event_id` | Même nom | 20260805123758 | 20260805123758 |
| `20260824_event_suggest_usage` | À rapprocher |  |  |
| `20260824_lumia_chat_usage_quota` | Même nom | 20260825095533 | 20260825095533 |
| `20260824_lumia_doc_rag_pgvector` | À rapprocher |  |  |
| `20260825_events_submission_source` | Même nom | 20260824215037 | 20260824215037 |
| `20260827_event_correction_proposals` | Même nom | 20260827113025 |  |
| `20260901_bug_reports_pages_and_attachments` | Même nom | 20260901110615 | 20260901110615 |
| `20260901_event_correction_category_whitelist` | Même nom | 20260901170341 |  |
| `20260901_list_proposal_candidates` | Même nom | 20260901145601 |  |
| `20260902_event_correction_daily_quota_10` | À rapprocher |  |  |
| `20260902_event_correction_operating_hours` | À rapprocher |  |  |
| `20260902_fix_list_proposal_candidates_radius` | À rapprocher |  | 20260902071208 |
| `20260904_tickets_en_cours` | Même nom | 20260904092702 |  |
| `20260907_scrum_198_event_liker_previews` | Même nom | 20260907103932 |  |
| `20260909_p1_security_hardening` | Même nom | 20260909150519 | 20260909150519 |
| `20260909_scrum_203_legal_acceptance` | Même nom | 20260909121216 | 20260909121216 |
| `20260911_cover_quota_and_suggest_organizer` | À rapprocher |  |  |
| `20260912_poster_analyze_draft_quota` | Même nom | 20260911124322 | 20260911124322 |
| `20260914081300_scrum_242_alpha_push_adaptations` | Même nom | 20260914082528 | 20260914082528 |
| `20260914_p1_sec_hardening_followup` | Même nom | 20260914081739 | 20260914081739 |
| `20260916_fix_ugc_sanitize_chr0` | Même nom | 20260916135627 | 20260916135627 |
| `20260920_moderation_review_skip_missing_occurrence` | Même nom | 20260920153046 | 20260920153046 |
| `20260922143544_scrum_285_agenda_messaging` | Version et nom | 20260922143544 |  |
| `20260922144027_scrum_285_messaging_followup` | Version et nom | 20260922144027 | 20260922144027 |
| `20260922144529_scrum_285_messaging_rls_no_recursion` | Version et nom | 20260922144529 | 20260922144529 |
| `20260923_scrum_277_account_deletion_pii_extras` | Même nom | 20260923094231 |  |
| `20260923_scrum_279_ai_processing_notices` | Même nom | 20260923094243 | 20260923094243 |
| `20261002122722_event_duration_bucket` | Même nom | 20261002123953 | 20261002123953 |
| `20261002130814_list_duration_bucket_on_discovery_rpcs` | Même nom | 20261002130935 |  |
| `20261006131602_direct_message_edit_delete` | Même nom | 20261006132714 | 20261006132714 |
| `20261007091910_direct_message_notification_type` | Même nom | 20261007092604 | 20261007092604 |
| `20261007091910_direct_message_push` | Même nom | 20261007092618 | 20261007092618 |
| `20261007100000_blog_posts` | Même nom | 20261007082733 | 20261007082733 |
| `20261007110845_eng_h1_analytics_events` | Même nom | 20261007113040 |  |
| `20261007160000_mutual_friend_likes` | Même nom | 20261007140642 |  |
| `20261009093722_push_personalization_policy` | Même nom | 20261015135457 |  |
| `20261016101835_event_correction_schedule_fields` | Version et nom | 20261016101835 | 20261016101835 |
| `20261027132743_account_deletion_private_content_purge` | Version et nom | 20261027132743 | 20261027132743 |
| `20261104150000_publication_store_guards` | Même nom | 20261104141322 | 20261104141322 |
| `20261117103000_bug_report_mobile_pages` | Même nom | 20261117092307 | 20261117092307 |
| `20261124112533_creator_edit_pending_suggestion` | Même nom | 20261124113948 | 20261124113948 |
| `20261201110000_album_001_security_hardening` | À rapprocher |  |  |
| `20261201110100_album_001_functional_schema` | À rapprocher |  |  |
| `20261201110200_album_001_historical_backfill` | À rapprocher |  |  |
| `20261201110300_album_001_notifications_stub` | À rapprocher |  |  |
| `20261214140000_album_001_comment_target` | À rapprocher |  |  |
| `20261215160000_territory_overview_published_at` | Version et nom | 20261215160000 | 20261215160000 |
| `20261216110000_territory_daily_gem` | Version et nom | 20261216110000 | 20261216110000 |
| `20261216130000_territory_memories_pulse` | Version et nom | 20261216130000 | 20261216130000 |
| `20261216143000_territory_pulse_live_window` | Version et nom | 20261216143000 |  |
| `20261217103656_social_mention_type` | Version et nom | 20261217103656 | 20261217103656 |
| `20261217103706_social_comment_mentions` | Version et nom | 20261217103706 | 20261217103706 |
| `20261217124522_territory_memory_feed` | Version et nom | 20261217124522 |  |
| `20261217133943_territory_memory_candidate_events` | Version et nom | 20261217133943 | 20261217133943 |
| `20261217135748_home_friend_activity` | Version et nom | 20261217135748 | 20261217135748 |
| `20261223110357_rel02_event_review` | Version et nom | 20261223110357 | 20261223110357 |
