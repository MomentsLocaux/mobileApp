# Découvrir — Mon territoire — Lot 0 conception

15 décembre 2026 · branche `docs/discover-mon-territoire-lot0`.

Phase d’exploration uniquement. Aucun code applicatif, aucune dépendance, aucune migration, aucune écriture distante.

Ticket : pas de ticket MVP existant. Cette refonte n’est pas dans le périmètre gelé Alpha (`ADR_002`, amendment 2026-09-08). Elle s’appuie sur l’accueil déjà livré (`HOME-CONTEXT-001`, `src/screens/home/HomeScreen.tsx`) et sur L’album du moment (`docs/ALBUM_DU_MOMENT.md`).

Décisions G1 à G9 validées le 15 décembre 2026. Le lot 1 est implémenté derrière `EXPO_PUBLIC_FEATURE_HOME_TERRITORY`, éteint par défaut. La migration `supabase/migrations/20261215160000_territory_overview_published_at.sql` a été appliquée le 15 décembre 2026 sur le projet lié `moments-locaux-dev` (`prymkgkafaovhzopslea`), à la demande. `events.published_at` existait déjà et était rempli : aucun backfill n’a réécrit ces dates. Le lot 3 (pépite) est codé. La migration `supabase/migrations/20261216110000_territory_daily_gem.sql` a été appliquée le 16 décembre 2026 sur `moments-locaux-dev` (`prymkgkafaovhzopslea`). Les réactions d’album écrivent `set_album_post_reaction`. La migration `supabase/migrations/20261216130000_territory_memories_pulse.sql` (`list_territory_memories`, `list_territory_pulse`) a été appliquée le 16 décembre 2026 sur `moments-locaux-dev` (`prymkgkafaovhzopslea`).

Périmètre MVP à respecter : pas de dashboard admin, pas de file de modération, pas de récompense Lumo tant que `FEATURE_GAMIFICATION` reste off, pas de Discovery Engine tant que `FEATURE_DISCOVERY` reste off.

## Synthèse

L’accueil actuel est déjà un fil contextualisé : salutation, hero temporel, prochaine sortie enregistrée, trois cartes, sélecteur de période, rayon, transfert vers la carte, signal social, et une carte « Ça bouge près de chez toi » qui désigne une commune du pool. Il n’existe pas d’indice 0–100, de compteurs exhaustifs, de radar cartographique, de pépite persistée, de fil d’activité territoriale, ni de défis exploitables.

Le pool accueil est plafonné à 120 événements et ne porte pas `created_at`. Les compteurs « du jour / gratuits / nouveautés » et l’indice ne peuvent pas être calculés de façon fiable sur le téléphone. La voie recommandée est une RPC d’agrégats PostGIS, pas un second catalogue.

Trois collisions de nom :

- `LocalPulseCard` raconte une commune du catalogue. Le « pouls local » demandé est un fil de signaux. Ne pas étendre la carte actuelle pour ce second sens.
- `home_location` dans `user_preferences` sert les notifications de proximité. Ce n’est pas le territoire de navigation.
- Le Discovery Engine (V2, flag off) a déjà un domaine de recommandations. Ne pas le réactiver pour cette refonte, et ne pas en créer un second.

Ajustement retenu : pas de module Défis. L’album est considéré en production. Le radar du lot 2 est une image Mapbox statique mise en cache par cellule, pas une seconde carte interactive. La pépite des comptes connectés est persistée en base. Les invités ne la voient pas.

---

## A. État actuel

### Accueil existant

Route : `app/(tabs)/index.tsx` → `src/screens/home/HomeScreen.tsx`.

`ScrollView` verticale, pas de liste virtualisée. Ordre réel :

1. `HomeHeader` — signature de marque, avatar, salutation « Bonjour {prénom} », Lumia si `features.lumiaChat`, cloche avec compteur non lu. La recherche ouvre la carte (`openSearch`), elle n’est pas un champ sur l’accueil.
2. `ContextualHero` — titres de règles (`buildHomeHero`) : week-end, samedi sans plan, soir, volume autour de soi.
3. `NextMomentCard` — prochain événement de l’agenda personnel, 30 jours, cœur, lien agenda.
4. `PendingSuggestionAccess` — accès aux propositions en attente.
5. Sans centre : état vide « Où as-tu envie de sortir ? » avec recherche de lieu et demande de position.
6. Avec centre : `NearbyMomentsSection` — créneau Maintenant / Ce soir / Demain / Week-end, au plus 3 cartes (`HOME_CARD_LIMIT`), compteur de créneau, rayon, élargissement, CTA carte.
7. `AdCard` si `features.ads` et s’il y a des cartes.
8. `LocalPulseCard` — commune la plus dense du créneau, au moins 2 événements. Le libellé dit « au moins » quand le pool n’est pas complet.
9. `SocialSignalCard` — un événement aimé par des suivis, flag `socialPeers`.
10. `HomeLumiaProposals` — masqué pour un compte professionnel.

Invité : la découverte est ouverte. Cœur, profil, notifications et propositions passent par `GuestGateModal`.

Rafraîchissement : pull-to-refresh, retour au premier plan, tick local toutes les 60 s (`useHomeFeed`). Le pool réseau est mis en cache 45 s par clé `lat.toFixed(3):lon.toFixed(3):rayon`.

### Contexte géographique réel

Priorité de centre dans `useHomeFeed` :

1. `useDiscoveryFiltersStore.place.center` (lieu choisi, session uniquement).
2. Position courante `useLocation` / `useLocationStore` (mémoire, permission foreground).
3. Dernier snapshot `discovery-snapshots-v2-duration-bucket` (AsyncStorage), libellé « Dernière zone consultée ».

Rayon : `place.radiusKm`, borné par `DISCOVERY_MIN_RADIUS_KM` (5) et `HOME_NEARBY_MAX_RADIUS_KM` (80). Défaut `DISCOVERY_DEFAULT_RADIUS_KM` = 20.

`useLocation` demande la permission foreground au montage s’il n’y a pas encore de décision. Pas de suivi arrière-plan pour l’accueil. `expo-task-manager` et `src/tasks/proximity-location.ts` existent pour la proximité notifications ; ils ne doivent pas servir cette refonte.

`set_home_location` (`src/services/push.service.ts`) écrit `user_preferences.home_location` (geography, index GiST) pour le ciblage push. `get_home_location_coords` ne renvoie les coordonnées que si la RLS/RPC l’autorise. Ce point n’est pas le centre de Découvrir.

Fuseau : les fenêtres « aujourd’hui / ce soir / week-end » sont calculées dans le fuseau de l’appareil (`src/utils/event-date-windows.ts`). `list_map_viewport` utilise `date_trunc('day', now())` côté base. Si la base est en UTC, le jour serveur et le jour local divergent. Tout compteur « sorties du jour » doit recevoir les bornes locales du client.

Il n’y a pas de commune canonique. `events.city` est un texte libre, parfois « Ville, précision ». `place.label` est un libellé de recherche.

### Données événementielles disponibles

Table `events`, lecture découverte via `list_map_viewport` (`supabase/migrations/20261002130814_list_duration_bucket_on_discovery_rpcs.sql`) :

- Filtre : `status = 'published'`, `visibility = 'public'`, bbox, exclusion (0,0).
- Scopes temporels : `current` (défaut accueil), `upcoming`, `ongoing`, `all`. Le scope `current` garde le futur, le non terminé, et le commencé aujourd’hui sans `ends_at`.
- Champs renvoyés : titre, dates, `duration_bucket`, `schedule_mode`, `operating_hours`, lat/lon, adresse, ville, `is_free`, `price`, boost, statut, visibilité, compteurs commentaires/médias, créateur, slug catégorie, `interests_count`, `checkins_count`.
- Absents de cette RPC : `created_at`, `updated_at`, `likes_count`, `recurrence_rule`, description longue, médias.

`mapViewportRowToEvent` ne reconstruit pas `created_at`. Le bonus de fraîcheur de `scoreHomeEvent` (7 jours sur `created_at`) est donc inerte sur le pool accueil.

Plafond accueil : `HOME_POOL_LIMIT = 120`. `complete` n’est vrai que si la RPC renvoie moins que la limite. Au-delà, l’UI doit dire « au moins ». C’est déjà le contrat de `LocalPulseCard` et `mapMomentsCta`.

Index géo : `idx_events_location` (GiST) dans `supabase/migrations/archive/202511272300_postgis_location_geography.sql`. `list_map_viewport` filtre par bbox sur latitude/longitude, pas par `ST_DWithin`. `list_proposal_candidates` filtre par rayon.

Modèle temporel réel :

- Bornes `starts_at` / `ends_at`.
- `schedule_mode` : `ponctuel` | `recurrent` | `recurring`.
- `operating_hours` : créneaux structurés ou texte. `isEventLive` (`src/utils/event-status.ts`) exige le créneau du jour quand le planning est structuré.
- `duration_bucket` généré : exceptional 1–3 jours UTC, short 4–14, long 15+.
- Pas de table d’occurrences publiques. `event_source_occurrence` a été retirée du schéma public (`20260920_moderation_review_skip_missing_occurrence.sql`). Un événement multi-jours est une seule ligne. Le compteur « sorties du jour » doit tester le chevauchement du jour local, pas compter une ligne par jour.

Prix : `getEventPriceLabel` ne dit « Gratuit » que si `is_free` est vrai et qu’il n’y a pas de prix positif. Sinon « Tarif non renseigné ». `is_free` peut être nul (corrections). Le mapper viewport fait `Boolean(row.is_free)`, ce qui transforme `null` en `false` et perd la distinction. Un compteur « Gratuites » doit tester `is_free IS TRUE` dans une requête dédiée, jamais le booléen déjà coercé.

Publication : `events` n’a pas de `published_at`. `created_at` mélange création organique, suggestion et ingestion OpenAgenda. `updated_at` bouge aux corrections techniques. Il n’existe pas de journal `event_status_history`. Aucune date de publication fiable n’est exposée à l’accueil.

### Carte et marqueurs

Écran carte : `app/(tabs)/map.tsx`, `MapWrapper` (`@rnmapbox/maps` 10.2.7), style existant, `SearchResultsBottomSheet` (Gorhom).

Marqueurs : PNG de catégorie dans `assets/map-markers/`, registre `src/constants/map-marker-assets.ts`. Couleur de catégorie conservée dans l’asset. Propriété Mapbox : `icon` = slug. Aucun état imminent, en cours, nouveauté ou enregistré sur le symbole.

Transfert accueil → carte : `filtersForHomeTimeSlot` + `useMapTransferStore.setHomeTransfer`. Même période et même zone. C’est le parcours de remplacement à conserver.

### Album du moment

Flag `features.eventAlbum`, défaut **off**.

UI opérationnelle dans le dépôt, branchée sur les soumissions historiques :

- Route `/events/[id]/album` sans paramètre de focalisation.
- `EventAlbumScreen` charge `EventMediaSubmissionsService.listApprovedWithAuthors` (`status = 'approved'`).
- Les posts officiels sont un adaptateur virtuel sur `cover_url` + `event_media`.
- Réactions : `toggleAlbumPostReaction` met à jour l’état React local. Le commentaire de code dit que la persistance serveur n’est pas branchée.
- Commentaires : `AlbumCommentsService.ensureTarget` appelle `ensure_album_post_for_comment`.

Schéma local, documenté comme non appliqué à distance (`docs/ALBUM_DU_MOMENT.md`) :

- `event_album_posts`, `event_album_post_reactions`.
- RPC `set_album_post_reaction`.
- RLS : lecture publique seulement si `status = 'published'` et `visible_media_count > 0`, ou auteur.
- Bucket privé `event-album-media`.
- Mesure citée dans la migration : ~109k couvertures, ~2 `event_media`, ~1 soumission approuvée.

Cycle de vie réutilisable : `resolveEventAlbumLifecycle` → `upcoming | ongoing | completed | cancelled | postponed | unknown`. Il ne couvre pas « imminent dans 2 h ». Une absence de `ends_at` sans planning explicite donne `unknown`, pas `completed`. C’est la bonne prudence.

Pas de requête « publications approuvées dans un rayon ». Pas de deep link vers une publication.

### Likes, favoris, social, notifications

- Cœur accueil = intérêt d’agenda (`ensureEventHearted` / `AgendaService.listInterestedEventIds`), pas une présence.
- Favoris : `favoritesStore` persisté.
- Stats cartes : `EventCardStatsService` (`get_event_public_stats`, `get_event_friend_favorite_counts`, aperçus de likers). Le signal social n’expose un liker que dans ce contrat déjà filtré.
- Blocages : `user_blocks`, utilisés par la messagerie. Aucun filtre équivalent sur un fil territorial, parce que ce fil n’existe pas.
- Notifications : inbox `NotificationsService`, types dont `event_published`, `event_nearby_new`, `event_nearby_live`, `media_approved`, et des types gamification/discovery non affichés quand les flags sont off. L’inbox est personnelle. Ce n’est pas un journal public du territoire.
- Analytics allow-list : 12 noms dans `src/utils/analytics-events.ts`, dont `home_viewed`, `home_card_tapped`, `home_card_dismissed`. Propriétés strictes, pas de coordonnées, pas de texte libre. Toute extension exige le même sanitize et la RPC `track_analytics_events`.

### Défis, badges, Lumo

Présents comme types (`Badge`, `UserMission`, `Transaction`, `UserXPLevel`) et comme flag V2.

Absents comme produit mobile :

- Aucun écran missions / boutique / wallet dans l’arbre Alpha.
- `LocalStatusService.getForUser` retourne un statut vide tant que `GAMIFICATION_ENABLED` est faux. La RPC `get_local_status` n’est pas appelée.
- `FEATURE_CHECKIN` est off : une progression « participer » n’a pas de preuve.
- Les classements communautaires (`lumo_total`) ne s’affichent que si le flag est on (`CommunityProfileScreen`).

Décision de cette phase : le module « Mes défis locaux » n’a pas de brique exploitable. Le masquer. Ne pas créer de missions, de barres ou de récompenses parallèles.

### Persistance, cache, flags, dépendances

| Mécanisme | Emplacement | Rôle |
| --- | --- | --- |
| Snapshots accueil/carte | `hydrateDiscoveryCache.ts`, clé `discovery-snapshots-v2-duration-bucket` | Dernier centre, rayon, ids (80 max accueil) |
| Cache événements | `event-cache-store-v2-duration-bucket` | Fiches légères pour réaffichage |
| Filtres découverte | `discoveryFiltersStore` | Session, non persisté |
| Position | `locationStore` | Session |
| Cœurs / favoris | Zustand persist | Compte local, à réconcilier avec l’agenda |
| Inbox notifications | mémoire 45 s | Pas un cache territorial |

Flags utiles : `eventAlbum` off, `gamification` off, `discovery` off, `checkin` off, `socialPeers` on, `lumiaChat` et `eventSuggest` on en canal Alpha, `ads` off par défaut, `nearbyPlaces` off.

Dépendances déjà installées et suffisantes : Expo Router 6, RN 0.81, Reanimated 4, Gesture Handler, `react-native-svg` 15.12, `@rnmapbox/maps` 10, `expo-image`, `expo-haptics`, `expo-linear-gradient`, `expo-location`, Zustand 5, `@gorhom/bottom-sheet` 5, Lucide. Pas de bibliothèque de graphiques, de carrousel ou de server-state. Ne pas en ajouter.

`useReduceMotion` existe et est déjà utilisé par l’album.

Assets : logo et signature (`assets/brand/signature-b`, `HomeBrandSignature`), marqueurs de catégories, avatars. Pas d’illustration de territoire, de cadeau fermé/ouvert, ni de défis. Les photos de maquette ne sont pas dans le dépôt et ne doivent pas être embarquées.

Charte : `colors.brand.page` `#F4FBF6`, `colors.brand.text` `#1A3329`, `colors.brand.secondary` `#7CB518`, `colors.brand.error` `#E63946`. Attention : `colors.brand.primary` est l’encre, pas le vert.

### Déjà opérationnel / partiel / absent

| Opérationnel | Partiel | Absent |
| --- | --- | --- |
| Accueil contextualisé, 3 cartes, créneaux, rayon, transfert carte | Compteurs non exhaustifs au-delà de 120 | Indice 0–100 |
| Position, lieu manuel de session, dernier snapshot | Priorité manuelle sans action « revenir à ma position » sur l’accueil | Territoire partagé typé (source, précision, commune, fuseau) |
| Salutation prénom, hero horaire | Hero sans commune ni rayon | Bandeau nouveautés depuis la dernière visite |
| Marqueurs catégorie, carte complète, cœurs, partage | Marqueurs sans état temporel | Radar sur l’accueil |
| Album par événement, flag off, réactions locales | Schéma album non confirmé en production, pas de requête géo | Carrousel « moments vécus près de toi » |
| Inbox notifications, analytics 12 événements | | Pouls local (fil) |
| Types Lumo / missions / statut local | Tout est derrière un flag off et sans UI Alpha | Défis locaux |

---

## B. Matrice de réutilisation

### 1. Accueil contextuel

| | |
| --- | --- |
| Besoin | Logo, notifications, avatar, salutation horaire, commune, rayon, changement de territoire, bandeau de nouveautés. |
| Brique | `HomeHeader`, `HomeBrandSignature`, `UserAvatar`, `ContextualHero`, `buildHomeHero`, `NotificationsService.getUnreadCount`, `GuestGateModal`. |
| Couverture | Header et hero : fortes. Commune, rayon dans le header, bandeau : absents. |
| Décision | **EXTEND** `HomeHeader` + `ContextualHero`. **CREATE** le bandeau et la persistance de dernière visite, aucun équivalent. |
| Dépendances | Contexte territorial. Date de publication fiable pour le bandeau. |

La salutation actuelle est seulement « Bonjour {prénom} ». `buildHomeHero` a déjà les règles d’heure et de week-end (« Le week-end commence ici », « Et si tu sortais un peu ? »). Étendre ces règles vers le header, sans second moteur de copy.

Persistance proposée, locale, AsyncStorage : `home-last-successful-visit-v1` = `{ userKey, territoryKey, visitedAt }`. À l’ouverture, figer `visitedAt` précédent pour la session, n’écrire le nouveau seuil qu’après un chargement réussi, au prochain cold start. Invité : clé `guest`. Changement de territoire : le seuil précédent ne s’applique pas à l’autre cellule ; pas de bandeau, ou bandeau neutre « Nouveau territoire » sans compteur hérité. Premier accès : pas de bandeau.

Le bandeau ne peut pas reposer sur `updated_at`. Tant qu’il n’y a pas de date de publication, le bandeau reste masqué. Voir décision G1.

Clic : ouvrir la carte ou une liste avec exactement les ids annoncés, via `mapTransferStore` et le filtre déjà partagé. Ne pas ouvrir une liste dont le compteur a été recalculé entre-temps.

### 2. Indice d’activité locale

| | |
| --- | --- |
| Besoin | Score 0–100, facteurs, légende, explication, état « données insuffisantes ». |
| Brique | Pool accueil, `isEventLive`, `eventMatchesDatePreset`, `resolveEventAlbumLifecycle`, `list_proposal_candidates` (rayon + fenêtre). |
| Couverture | Les briques savent qualifier un événement déjà chargé. Elles ne savent pas agréger un territoire complet ni normaliser. |
| Décision | **CREATE** le calcul et `LocalActivityGauge` (SVG). **EXTEND** le résolveur de cycle pour l’imminence. Justification CREATE : aucun score, aucune jauge, aucune série historique. |
| Dépendances | RPC d’agrégats. Décisions G2 et G3. |

Ne pas calculer l’indice dans `useHomeFeed` sur les 120 lignes. Un échantillon tronqué produirait un indice bas et instable, contradictoire avec l’UI qui dit déjà « au moins ».

### 3. Indicateurs de sorties

| | |
| --- | --- |
| Besoin | Trois cartes : jour, gratuites (`is_free IS TRUE`), nouveautés publiées. Clic = liste exacte. |
| Brique | `eventMatchesDatePreset(..., 'today')`, `getEventPriceLabel`, `filtersForHomeTimeSlot`, `applySearchCriteria`, `NearbyMomentsSection`. |
| Couverture | Le filtre « aujourd’hui » et le transfert carte existent. Le compteur exact et le filtre « gratuit » / « publié depuis » n’existent pas sur la carte. |
| Décision | **EXTEND** les filtres découverte et la navigation carte. **CREATE** les trois cartes. Les compteurs viennent de la même RPC que l’indice. |
| Dépendances | G1 pour les nouveautés. Ne pas confondre avec le bandeau « depuis ma dernière visite ». |

Fenêtre nouveautés recommandée, distincte du bandeau : publications dont la date de publication tombe dans les dernières 24 h glissantes, affichée « depuis 24 h ». Une journée calendaire est plus lisible mais coupe à minuit un événement publié à 23 h. À valider (G1).

Le clic doit poser les critères puis ouvrir `/(tabs)/map` avec le sheet de résultats, pas une troisième liste. Les filtres carte doivent apprendre `isFree: true` et une fenêtre de publication. Tant que ces filtres n’existent pas, le clic ouvre la carte sur le jour, et le compteur ne doit pas promettre un filtre que la carte ne sait pas rejouer. Mieux : la RPC renvoie aussi les ids plafonnés (par exemple 80) et le transfert épingle ces ids. Au-delà du plafond, le libellé reste « 80+ » et la carte reprend le même filtre serveur.

### 4. Radar local

| | |
| --- | --- |
| Besoin | Carte du territoire, position, événements, rayon, recentrage, accès carte complète, marqueurs d’état, aperçu au tap. |
| Brique | `MapWrapper`, `list_map_viewport`, marqueurs PNG, `mapTransferStore`, `EventHeartButton`, `MapDiscoveryEventCard`, `focusForHomeEvents`. |
| Couverture | La carte complète couvre le besoin. Rien n’est embarqué dans l’accueil. Les états de marqueur n’existent pas. |
| Décision | **EXTEND** le transfert et les marqueurs de la carte complète. **CREATE** un aperçu léger d’accueil. Ne pas monter un second `MapWrapper` dans le `ScrollView`. Justification au chapitre E. |
| Dépendances | Même contexte que les compteurs. Lot 2 après le socle. |

### 5. Pépite du jour

| | |
| --- | --- |
| Besoin | Sélection déterministe, carte mystère, révélation, fiche, favori, partage, persistance. |
| Brique | Ranking accueil (`rankHomeEvents` diversifie déjà les catégories), `EventCoverImage` / `HomeEventVisual`, `expo-haptics` via `src/utils/haptics.ts`, `EventShareSheet`, cœur, `useReduceMotion`, Reanimated. |
| Couverture | Les actions événement existent. La sélection quotidienne et l’illustration n’existent pas. Le blog `blog_posts.kind = 'highlight'` est une file éditoriale web, modérée, pas une pépite personnelle. |
| Décision | **EXTEND** la carte événement et les actions. **CREATE** l’algorithme, la persistance locale et les deux illustrations. Justification : aucun équivalent quotidien par utilisateur et par cellule. Ne pas brancher un LLM. Ne pas réutiliser le score blog (likes, vues, présences). |
| Dépendances | Contexte territorial normalisé (G3). Module masqué si aucun candidat avec couverture et date fiable. |

### 6. Moments vécus près de toi

| | |
| --- | --- |
| Besoin | Carrousel de publications approuvées du territoire, réactions réelles, ouverture de l’album. |
| Brique | `AlbumPostCard`, `AlbumReactionChips`, `EventAlbumEntryCard`, `EventMediaSubmissionsService`, schéma `event_album_posts`. |
| Couverture | Le composant de carte et l’écran album couvrent un événement déjà ouvert. Il n’y a pas de sélection géographique, les réactions ne sont pas persistées dans l’UI, la route ne focalise pas une publication. |
| Décision | **REUSE** `AlbumPostCard` / réactions une fois la persistance branchée. **EXTEND** la route album avec un `postId` optionnel. **CREATE** une requête « posts publiés dans le rayon » uniquement après application des migrations. Pas de nouveau modèle de publication. |
| Dépendances | Validation humaine des migrations album. Volume réel. Flag `eventAlbum`. |

Si les migrations ne sont pas en production, le module reste absent, pas simulé. `AlbumPostCard` aujourd’hui affiche des soumissions par événement ; un carrousel territorial ne peut pas faire N appels `listApproved` (N+1).

### 7. Pouls local

| | |
| --- | --- |
| Besoin | 3 à 5 lignes d’activité réelle, regroupées, sans like privé, sans présence inventée. |
| Brique | `LocalPulseCard` (autre sens), notifications personnelles, compteurs `interests_count` / `comments_count`, posts album. |
| Couverture | Aucun journal d’activité. |
| Décision | **CREATE** un petit contrat de signaux, alimenté par une RPC d’agrégats, pas par une table de feed. Justification : aucune vue, aucun journal, et `LocalPulseCard` ne raconte pas les mêmes faits. La carte commune actuelle reste le CTA « voir cette commune sur la carte » tant que le nouveau module n’existe pas ; la renommer en interne au moment de l’implémentation pour éviter le double sens (`HomeCityClusterCard`). |
| Dépendances | Décision G4. Album pour les signaux de publication. |

Signaux honnêtes, dans l’ordre de confiance :

1. Événement publié dans le territoire (dès qu’une date de publication existe).
2. Événement en cours ou commençant dans les 2 h (dates déjà connues).
3. Publication d’album `published` dans le territoire (après migrations).
4. Intérêt agrégé : « Plusieurs personnes ont enregistré {titre} » seulement si `interests_count` dépasse un seuil public déjà exposé, sans nom.

Exclus : like privé, check-in (flag off), « nouvelle édition » (pas de relation d’édition fiable ; `event_source_occurrence` absent), notification personnelle, signal social déjà montré dans `SocialSignalCard`.

### 8. Mes défis locaux

| | |
| --- | --- |
| Besoin | Jusqu’à 3 défis avec progression réelle et récompense serveur idempotente. |
| Brique | Types `Mission` / `Badge`, `LocalStatusService`, flags `gamification` et `checkin`. |
| Couverture | Nulle dans l’Alpha visible. |
| Décision | **REUSE** rien pour l’instant. **Ne pas CREATE.** Masquer le module. Une intégration future ne peut passer que par le système Lumo existant, flag on, attribution serveur. |
| Dépendances | Décision produit G5. Hors de cette refonte tant que le flag reste off. |

### Socle transverse

| Sujet | Décision | Justification |
| --- | --- | --- |
| Contexte territorial | **EXTEND** `discoveryFiltersStore` + snapshot | Le lieu manuel gagne déjà sur le GPS. Il manque la source, la précision, la cellule, le fuseau, et l’action de retour au GPS. |
| Liste verticale | **REUSE** `ScrollView` | Huit modules courts. Pas de virtualisation imbriquée. Pas de nouvelle lib de liste. |
| Carrousels | **EXTEND** `ScrollView` horizontal | Déjà le geste natif. `react-native-pager-view` existe mais n’apporte rien ici. |
| Jauge | **CREATE** en SVG | `react-native-svg` est installé. Pas de lib de charts. |
| Sheet d’explication | **REUSE** le motif de sheet déjà utilisé (`AlbumPostCommentsSheet` / Gorhom sur la carte) | Un seul type de sheet, tokens `surface`. |
| Analytics | **EXTEND** l’allow-list | Nouveaux noms seulement après sanitize. |
| Feature flag | **EXTEND** `features.ts` | `homeTerritory` défaut off, pour ne pas remplacer l’accueil Alpha d’un coup. |

---

## C. Architecture proposée

### React Native

Garder `HomeScreen` et `useHomeFeed`. Ajouter un registre de sections, pas un nouvel écran parallèle.

```text
HomeScreen
  useTerritoryContext()          // centre, source, cellule, rayon, jour local
  useHomeOverview(context)       // RPC agrégats, cache
  useHomeFeed()                  // conservé pour hero, agenda, 3 cartes, social, tant que le parcours de remplacement n’est pas validé
  sections.config.ts             // ordre, flag, hideIfEmpty
```

Noms à créer seulement s’ils n’existent pas : `TerritoryActivitySection`, `LocalActivityGauge`, `LocalActivityInfoSheet`, `TerritoryMetricsRow`, `NewDiscoveriesBanner`, `LocalRadarPreview`, `DailyGemCard`, `LocalMemoriesSection`, `LocalPulseSection`. Ne pas créer `DiscoveryHomeScreen` : l’écran existe.

Ordre par défaut, une fois le flag on :

1. Header étendu.
2. Bandeau nouveautés si le seuil et la date de publication le permettent.
3. Bloc Mon territoire : jauge, 3 indicateurs, radar.
4. Pépite.
5. Conservation temporaire : prochaine sortie, sélecteur de période, 3 cartes, accès carte. C’est le parcours de recherche/filtrage actuel. Il ne disparaît qu’après validation explicite (G6).
6. Moments vécus, pouls, défis : chargés après, masqués si vides ou non fiables.

`ScrollView` unique. Les carrousels sont horizontaux. Skeletons par module (`Home` n’a pas de skeleton dédié aujourd’hui : **CREATE** un skeleton de carte réutilisable). Erreur d’un module secondaire : la section affiche un réessai local, le reste reste utilisable.

Chargement :

1. Header immédiat (profil déjà en mémoire, compteur notif en parallèle, échec isolé).
2. Contexte territorial synchrone (GPS mémoire, lieu manuel, snapshot).
3. `get_territory_overview` pour indice, facteurs, compteurs, ids de nouveautés, disponibilité pépite, événements du radar (plafond).
4. Pépite : résolution locale à partir des candidats de l’overview, puis persistance.
5. Après le premier frame utile : souvenirs, pouls. Défis : non chargés.

Annulation : `AbortSignal` existe déjà sur `listMapViewport`. Le même `requestRef` que `useHomeFeed` doit invalider une réponse si la cellule change.

Pull-to-refresh : overview + modules secondaires. Retour au premier plan : recalcul des libellés temporels tout de suite, réseau seulement si le cache overview a plus de quelques minutes (proposition : 3 minutes, à caler sur les 45 s du pool actuel qui sont trop courts pour un agrégat). Pas d’abonnement Realtime.

Le tick 60 s actuel peut mettre à jour les textes (soir, imminence) sans refetch. Un refetch d’overview au franchissement d’une heure locale ou au retour actif suffit.

### Contexte territorial

Type proposé, dérivé des modèles existants, sans nouvelle table :

```text
TerritoryContext
  center: { latitude, longitude }
  source: 'gps' | 'manual' | 'last_known'
  accuracyM: number | null
  label: string                    // place.label ou events.city dominant, sinon « Autour de toi »
  radiusKm: number
  timeZone: string                 // appareil
  localDayStart: ISO
  localDayEnd: ISO
  cellKey: string                  // lat/lon arrondis, voir G3
```

Règles :

- Lieu manuel prioritaire jusqu’à une action explicite « Utiliser ma position », qui efface `place.center` et relit le GPS déjà autorisé. Pas de nouvel appel `requestForegroundPermissionsAsync` si le statut est déjà connu.
- GPS refusé : snapshot, puis invitation à choisir un lieu (parcours carte déjà là). Pas de centre France silencieux.
- Ne pas écrire ce centre dans `user_preferences.home_location`.
- Une même `cellKey` + `radiusKm` + jour local alimente indice, compteurs, radar, pépite, souvenirs et pouls.

### Données

Ne pas télécharger le catalogue.

RPC proposée, security invoker, `GRANT` anon + authenticated, filtres identiques à la découverte publique (`published`, `public`, pas de contenus bloqués) :

`get_territory_overview(p_lat, p_lon, p_radius_km, p_day_start, p_day_end, p_now)`

Retour compact :

- `reliability: 'ok' | 'insufficient' | 'empty'`
- facteurs bruts (volumes, pas le score final si l’on veut garder la formule côté client configurable — préférence : score calculé en SQL avec poids en arguments, pour une seule définition)
- `today_count`, `free_count`, `published_recent_count`
- `live_count`, `imminent_count`
- jusqu’à N événements radar (id, lat, lon, catégorie, état temporel)
- jusqu’à N ids « aujourd’hui », « gratuits », « nouveautés » pour que le clic ouvre exactement le compteur
- `catalog_count_14d` pour distinguer territoire vide et catalogue maigre
- `truncated: boolean`

Implémentation SQL : `ST_DWithin(events.location, point, radius_m)` sur l’index GiST existant. Compter les événements distincts. Un multi-jours compte une fois s’il chevauche `[p_day_start, p_day_end]`. Les récurrents sans occurrences : utiliser `starts_at`/`ends_at` et, si `operating_hours` est structuré, le créneau du jour. Si le planning est du texte libre, ne pas inventer une occurrence : compter la ligne seulement si l’intervalle borné chevauche le jour, et exposer `schedule_uncertain` si beaucoup de lignes n’ont pas de fin.

Cette RPC remplace, pour les agrégats, le pool de 120. Le pool actuel reste pour les 3 cartes tant qu’elles restent à l’écran.

Souvenirs et pouls : deux RPC légères séparées, appelées plus tard, pour qu’un échec album ne bloque pas Mon territoire.

- `list_territory_memories(...)` : posts `published`, événement dans le rayon, auteurs non bloqués dans les deux sens, médias visibles, pas de `pending`. Diversité : au plus 2 posts par `event_id`, au plus 2 par `author_id`, ordre `published_at` puis remplissage. Plafond 12.
- `list_territory_pulse(...)` : union limitée des signaux du chapitre B.7. Pas de vue matérialisée au départ. Pas de table `activity_feed`.

Pas d’Edge Function. Pas de cron. Le cache client (mémoire + snapshot) absorbe la répétition. Si la charge SQL le justifie plus tard, une cellule géographique pré-calculée serait une nouvelle table : décision G4, pas le lot 1.

`list_map_viewport` fait aujourd’hui un `COUNT` d’intérêts et de check-ins par ligne retournée. L’overview ne doit pas recopier ce motif. Les compteurs territoriaux sont des `COUNT(*) FILTER` / `COUNT(DISTINCT category)`.

### Pépite — persistance

Table serveur, comptes connectés uniquement (G7). Clé : `user_id + local_date + cell_key + radius_bucket`.

Valeur : `event_id`, `revealed_at`, `replaced_from_event_id`.

Invité : module absent. Pas de copie locale faisant foi.

Sélection déterministe côté serveur, idempotente pour la même clé :

- Éligible : publié, public, dans le rayon, couverture présente, début dans les 14 jours ou en cours, pas terminé.
- Score : catégorie peu présente dans les 7 dernières pépites du compte, bonus slug `insolite-ephemere`, bonus nouveauté via `published_at`, malus distance, malus si déjà enregistré.
- Départage : hash stable `cellKey + date + eventId`.
- Un déplacement GPS à l’intérieur de la même cellule ne change pas la pépite.
- Si l’événement n’est plus éligible au prochain chargement : un remplacement, mémorisé, puis masquage si plus aucun candidat.

Révélation : `revealed_at` en base. Reanimated + `haptics.impactLight`. `useReduceMotion` : pas d’ouverture animée, passage direct à la carte événement. Illustration à produire (absente du dépôt). Pas de reroll, pas de streak, pas de Lumo.

### Album

Ne pas dupliquer les réactions. Brancher l’UI sur `set_album_post_reaction` avant d’afficher des compteurs sur l’accueil. Tant que l’état est seulement local, l’accueil n’affiche pas de réactions.

Ouverture : `/events/{id}/album?postId=` si la route est étendue. « Voir plus » : carte filtrée sur le territoire avec un point d’entrée album, pas un nouveau réseau. Un écran dédié n’est pas nécessaire pour le premier incrément ; la carte + l’album existants suffisent. À reconsidérer seulement si le volume de souvenirs le demande.

URL signées : bucket privé prévu. L’accueil ne doit afficher que des URL déjà autorisées par la RLS (couvertures publiques historiques, ou URL signée courte régénérée). Pas de média `pending`.

### Navigation conservée

| Geste actuel | Devenir |
| --- | --- |
| Recherche du header | Inchangé : carte + recherche |
| Créneau Maintenant / Ce soir / Demain / Week-end | Conservé dans le bloc liste au lot 1 (G6). Les indicateurs du jour ouvrent le filtre Aujourd’hui. |
| « Voir sur la carte » | Inchangé : `applySlotToMap` |
| Élargir le rayon | Inchangé, explicite, jamais silencieux |
| Cœur, partage, fiche | Inchangés |
| Signal social | Conservé, non dupliqué dans le pouls |
| Publicité, Lumia, propositions | Inchangées, flags actuels |

### Analytics à ajouter à l’allow-list

Seulement des tokens et des entiers. Jamais de lat/lon, de nom de commune libre, ni de rayon précis au mètre. `radius_bucket` (`5`, `20`, `40`, `80`) et `source` (`gps`, `manual`, `last_known`) suffisent.

Événements proposés, en plus de `home_viewed` : `home_module_impression`, `home_territory_changed`, `home_new_discoveries_opened`, `territory_metric_clicked`, `local_activity_info_opened`, `local_radar_map_opened`, `daily_gem_revealed`, `daily_gem_opened`, `local_memory_opened`, `local_pulse_opened`.

Impression : une fois par module et par `cellKey` + jour, mémorisée dans un ref, pas à chaque rerender. `home_viewed` actuel reste pour le bloc de cartes.

Objectifs produit lisibles avec l’existant : `app_opened` et `home_viewed` pour le retour ; `session_end` pour ne pas optimiser le temps passé ; `event_viewed` / `event_favorited` pour la découverte ; les nouveaux événements pour l’engagement par module. La rétention J7/J30 se calcule côté entrepôt à partir de `app_opened`, pas dans le client.

### Performance cible

À mesurer sur appareil release, pas à promettre ici :

- Premier contenu utile (header + jauge ou état vide) sans attendre souvenirs / pouls.
- Overview : une RPC, pas N+1.
- Images : `expo-image`, miniatures déjà préfetchées par `prefetchEventMedia`.
- Radar : pas de second `MapView` monté pendant le scroll.
- Mémoire : la carte complète reste démontée hors onglet carte, comportement actuel à préserver.

---

## D. Indice d’activité

### Données réellement disponibles

Pour un cercle et un instant :

- Volume d’événements publiés publics qui chevauchent aujourd’hui, demain, ou une fenêtre 48 h.
- Nombre de `category` distinctes.
- Part à moins de X km (la distance est calculable en SQL).
- Part en cours, imminente, future, via `starts_at` / `ends_at` / `operating_hours`.
- `is_free IS TRUE`, à ne pas mettre dans l’indice : ce n’est pas un facteur demandé, seulement un compteur.
- `interests_count` existe mais mesure des enregistrements, pas une fréquentation. Ne pas l’utiliser dans l’indice.
- Fraîcheur de publication : **non disponible** de façon fiable.

Séries historiques par commune, par jour de semaine ou par saison : **absentes**. Pas de table d’instantanés. Les percentiles historiques ne sont pas calculables sans commencer à stocker, pendant des semaines, des agrégats par cellule. Ce stockage serait une nouvelle table et un cron : hors lot 1.

### Normalisation recommandée

Rejeter :

- Un score brut « nombre d’événements » : une métropole sature, un village est toujours bas.
- Les percentiles historiques : pas de données, et ils puniraient une commune le jour où son catalogue est pourtant plein par rapport à son habitude creuse.
- Un indice affiché quand le catalogue 14 jours du cercle est trop mince.

Retenir une hybride à seuils absolus logarithmiques, dont les plafonds grandissent avec le rayon, pas avec la population (inconnue) :

- Volume V : `100 * min(1, ln(1 + n) / ln(1 + Vcap))`
- `Vcap = 25 * sqrt(radiusKm / 20)` — à 20 km, ~25 événements sur la fenêtre saturent le volume ; à 5 km, ~12,5 ; à 80 km, ~50.
- Diversité D : `100 * min(1, categories / 6)` — 6 catégories distinctes saturent, indépendamment de la taille. Une petite commune variée n’est pas punie.
- Temporalité T : part pondérée des événements de la fenêtre qui sont en cours (1), imminents < 2 h (0,7), plus tard aujourd’hui (0,45), demain (0,25). Cela bouge dans la journée sans s’effondrer à 23 h si demain est inclus dans la fenêtre avec un poids faible.
- Proximité P : part des événements de la fenêtre à moins de `min(5 km, radiusKm)`. Si l’utilisateur a choisi un rayon de 5 km, P = 100 dès qu’il y a des événements. On ne pénalise pas un choix de rayon déjà serré.
- Fraîcheur N : **retirée de la formule tant que G1 n’a pas de date de publication**. Ses 10 % sont redistribués : V 40, D 25, T 20, P 15.

Formule initiale, configurable dans la RPC (arguments ou constante SQL unique, pas de poids en dur dans le composant) :

`I = 0,40 V + 0,25 D + 0,20 T + 0,15 P`

Fenêtre d’analyse affichée : « aujourd’hui et demain », pas « la vie de la commune ».

### Données insuffisantes

`catalog_count_14d < 3` ou aucun événement géolocalisé dans le rayon : état `insufficient`.

UI : pas de nombre. Titre conservé « Ça bouge près de toi ! ». Légende du type « Le catalogue de ce territoire est encore léger » et action « Élargir à {rayon+20} km ». Jamais « commune inactive ».

`catalog_count_14d >= 3` et `n = 0` sur la fenêtre : indice bas mais réel, légende « Une journée tranquille », plus « Voir les prochains jours ».

`truncated = true` : ne pas afficher l’indice. Afficher l’état insuffisant technique « Calcul indisponible » et les compteurs seulement s’ils sont exacts. Avec `ST_DWithin` et des agrégats, la troncature ne devrait concerner que la liste d’ids, pas le `COUNT`.

### Exemples de calcul

Illustrations de la formule, pas des mesures de production. À rejouer en lecture seule sur quelques cellules avant de figer les plafonds.

Rayon 20 km, `Vcap = 25`.

| Territoire illustratif | n | catégories | T (0–100) | P (0–100) | V | D | I |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Village, 2 événements demain, 2 catégories, loin du centre | 2 | 2 | 25 | 0 | 34 | 33 | 27 |
| Ville moyenne, 8 événements aujourd’hui, 5 catégories, moitié < 5 km, plusieurs dans l’après-midi | 8 | 5 | 55 | 50 | 67 | 83 | 66 |
| Métropole, 40 événements, 8 catégories, beaucoup en cours, proches | 40 | 8 | 80 | 70 | 100 | 100 | 92 |
| Catalogue de 1 événement sur 14 jours | — | — | — | — | — | — | état insuffisant, pas un 0 |

Le village n’est pas à 0. La métropole plafonne sans dépasser 100. Un samedi chargé et un lundi calme du même endroit divergent surtout par T et par n, pas par un bonus de week-end artificiel.

### Coût et fraîcheur

Un appel par cellule (précision ~2 km) et par rayon, pas par fix GPS.

Coût SQL : un index GiST + agrégats. Pas de jointure profil, pas de count d’intérêts par événement. Ordre de grandeur visé : une requête courte, payload de quelques kilo-octets.

Actualisation : cache client 3 minutes, invalidé au changement de cellule, de rayon ou de jour local. Recalcul au retour premier plan si le cache est périmé, et au passage d’une heure locale si l’écran est focus. Pas de seconde.

Explicabilité, dans la sheet : la fenêtre, les quatre facteurs, la phrase « cet indice décrit le catalogue Moments Locaux, pas le nombre de personnes sur place », et l’état insuffisant le cas échéant. Poids affichés tels que configurés.

Légendes, sans jugement de la commune : sous 35 « Une journée tranquille » ; 35–59 « De belles découvertes à faire » ; 60–79 « Une journée animée » ; 80+ « Un territoire en effervescence ».

Jauge : arc SVG, animation d’apparition une fois, puis valeur stable. Pas d’animation permanente. Réduction des mouvements : arc déjà à la valeur finale.

---

## E. Radar

### Options

| Option | Intérêt | Limite |
| --- | --- | --- |
| 1. Second `MapView` interactif dans l’accueil | Réutilisation maximale de Mapbox | Montage lourd, tuiles, gestes en conflit avec le scroll, deux cycles de vie, coût Mapbox par accueil ouvert. Déconseillé. |
| 2. `MapView` non interactif, `scrollEnabled={false}`, démonté hors écran | Vrai style, vrais symboles | Reste un moteur carte dans une liste. À ne tenter qu’après mesure, derrière flag. |
| 3. Image statique + marqueurs superposés | Scroll fluide, pas de moteur | Projection Web Mercator à écrire (petite fonction, pas de lib). Il faut une image : Static Images Mapbox (coût et token) ou fond illustré sans tuile. |
| 4. Réutiliser la surface carte de l’onglet | Zéro surcoût | La carte n’est pas montée sur l’onglet Découvrir. Impossible sans changer la navigation. |

### Recommandation

Lot 2 en deux temps.

**2a. Aperçu fonctionnel sans tuile.** Disque de rayon, position si `source = gps`, jusqu’à 12 marqueurs PNG déjà dans `assets/map-markers/`, projetés dans le cercle à partir du centre et du rayon. Bouton recentrer (revient au GPS si autorisé, sinon no-op honnête). CTA « Explorer mon territoire » = `applySlotToMap` avec le créneau le plus pertinent (en cours s’il y en a, sinon aujourd’hui). Tap marqueur : aperçu compact réutilisant `HomeEventCard` ou `MapDiscoveryEventCard` (cœur, fiche). Une rangée horizontale des imminents sous le radar seulement s’il y en a au moins un ; sinon rien.

Cet aperçu reste utile sans Mapbox : il montre où, dans le rayon, se trouvent les événements. Il ne prétend pas être un plan de ville.

**2b. Seulement si 2a est validé visuellement et si le coût tuiles est accepté.** Image statique Mapbox en fond du même cadrage, marqueurs inchangés par-dessus. Pas de gestes carte. Le zoom et le déplacement restent sur l’écran Carte.

États de marqueur, couleurs de catégorie intactes, ajoutés par un anneau ou un point, pas par un changement de couleur de catégorie :

- À venir : PNG actuel.
- Imminent (début dans les 2 h, constante unique) : halo discret.
- En cours : anneau. Animation seulement sur la carte complète, et seulement si `useReduceMotion` est faux. Sur l’aperçu accueil : anneau statique.
- Nouveau : pastille, seulement avec date de publication fiable.
- Enregistré : le cœur déjà utilisé sur les cartes, pas un nouveau pictogramme de « présence ».

Ne jamais encoder une densité de personnes.

La carte complète peut recevoir les mêmes états plus tard, dans le `symbol` / les images de `MapWrapper`. Ce n’est pas un préalable de l’accueil.

Coûts : 2a = 0 tuile supplémentaire. 2b = une image par cellule et par session, à mettre en cache fichier. Le plein écran actuel ne change pas.

---

## F. Plan d’implémentation

Aucun lot ne démarre sans les décisions G qui le bloquent. Branche par lot, diff court.

### Lot 1 — Socle Mon territoire

Bloqué par G1 (nouveautés), G2 (formule), G3 (cellule). G6 peut rester « conserver la liste ».

Fichiers probables, sans les modifier dans cette phase :

- `src/screens/home/HomeScreen.tsx`, `src/hooks/useHomeFeed.ts`, `src/components/home/HomeHeader.tsx`, `ContextualHero.tsx`
- `src/utils/home-feed.ts` (copy et créneaux seulement)
- `src/store/discoveryFiltersStore.ts` (source du lieu)
- `src/utils/analytics-events.ts`
- `src/config/features.ts` (`homeTerritory`)
- nouvelle RPC dans `supabase/migrations/` — écriture locale seulement, application distante après validation humaine
- pas de réécriture de `list_map_viewport` dans le même diff

Critères : même centre pour jauge et compteurs ; compteurs rejouables sur la carte ; indice masqué si `insufficient` ; bandeau absent sans date de publication ; GPS non redemandé ; invité capable de lire le bloc ; liste, recherche et carte actuelles encore là.

Tests : fonctions pures de formule, de journée locale, de priorité manuelle vs GPS, de seuil de visite. Pas de test qui appelle Supabase.

### Lot 2 — Radar

Dépend du lot 1 (contexte + ids radar dans l’overview).

2a sans Mapbox supplémentaire. 2b conditionnel (G8).

États temporels via `resolveEventAlbumLifecycle` + règle d’imminence dans un utilitaire partagé, pour que l’album et le radar ne divergent pas sur « en cours ».

### Lot 3 — Pépite

Dépend de G3 et G7. Illustration à produire avant l’animation. Masquage si aucun candidat. Persistance locale testée (même cellule, autre fix, autre jour, événement disparu).

### Lot 4 — Communautaire

Ne démarre pas tant que :

- les migrations album ne sont pas validées et appliquées ;
- les réactions UI n’écrivent pas `set_album_post_reaction` ;
- un comptage réel des posts `published` géolocalisés n’a pas montré un volume affichable.

Sinon le module reste caché par le flag et par `hideIfEmpty`. Pas d’écran réseau social.

### Lot 5 — Défis

Retiré du plan de cette refonte. Accessibilité, analytics du socle et finition visuelle se font dans les lots 1 à 3, pas dans un lot gamification.

Le lot « finition » utile : réduction des mouvements, contrastes charte, impressions analytics, états lents. Il se greffe sur les lots 1–3.

### Risques

| Risque | Parade |
| --- | --- |
| Compteurs faux car pool à 120 | RPC d’agrégats, jamais le pool |
| `created_at` OpenAgenda = fausse nouveauté | Bandeau et compteur nouveautés masqués jusqu’à G1 |
| Jour UTC vs jour téléphone | Bornes locales envoyées à la RPC |
| Second MapView | Interdit en lot 2a |
| Album non migré | Module souvenirs absent |
| Réactions locales présentées comme réelles | Interdit sur l’accueil |
| Like lu comme une présence | Copy d’intérêt agrégé seulement, seuil public |
| Indice perçu comme un jugement de la commune | État insuffisant, légendes non dévalorisantes, sheet d’explication |
| Rayon élargi en silence | Interdit ; CTA explicite déjà présent (`widen`) |
| Remplacement de la recherche | Liste et transfert carte conservés jusqu’à G6 |
| Flag Alpha | `homeTerritory` off par défaut |
| `colors.brand.primary` pris pour le vert | Utiliser `colors.brand.secondary` |

---

## Décisions validées

Tranchées le 15 décembre 2026, une par une.

| Sujet | Décision |
| --- | --- |
| G1 Publication | Ajouter `events.published_at`, posé au passage à `published`. Backfill des lignes existantes avec `created_at`. Bandeau et compteur Nouveautés lisent cette colonne. Fenêtre du compteur : 24 h glissantes, distincte du bandeau « depuis la dernière visite ». |
| G2 Indice | `0,40 × volume + 0,25 × diversité + 0,20 × temporalité + 0,15 × proximité`. Pas de fraîcheur. Fenêtre aujourd’hui et demain. Sous 3 événements géolocalisés sur 14 jours : pas de score. |
| G3 Territoire | Cellule ≈ 2 km (lat/lon à 0,02°) plus rayon affiché 5, 20, 40 ou 80 km. Lieu manuel prioritaire jusqu’à « Utiliser ma position ». Position précise absente des analytics et de `home_location`. |
| G4 SQL | Trois fonctions : `get_territory_overview`, `list_territory_memories`, `list_territory_pulse`. Pas de vue matérialisée, pas de cron, pas de table de feed. |
| G5 Défis | Module masqué. Pas de mission, pas de Lumo, pas de check-in lu comme une présence. |
| G6 Liste actuelle | Conservée au lot 1. Retrait seulement quand indicateurs et radar ouvrent la même liste filtrée sur la carte. |
| G7 Pépite | Table serveur pour les comptes connectés, même pépite révélée d’un appareil à l’autre. Invités exclus. |
| G8 Radar | Image Mapbox statique en cache par cellule, marqueurs de catégorie superposés, sans gestes. « Explorer » ouvre la carte complète. |
| G9 Flag | `EXPO_PUBLIC_FEATURE_HOME_TERRITORY` éteint par défaut. |

Conséquence assumée de G1 : pour l’historique, « publié le » vaut « créé le », y compris un import OpenAgenda dont `created_at` est la date d’ingestion. Seules les publications postérieures à la migration ont une date de passage au statut `published`.

Conséquence de G7 par rapport à G4 : une table de pépite est nécessaire. Elle ne sert pas de fil d’activité. Forme minimale : `user_id`, `local_date`, `cell_key`, `radius_bucket`, `event_id`, `revealed_at`, `replaced_from_event_id`. Unicité sur `(user_id, local_date, cell_key, radius_bucket)`. RLS : chacun ne lit et n’écrit que ses lignes. Sélection et remplacement côté serveur, idempotents.

Conséquence de G8 : une requête Static Images par cellule et par rayon, puis cache fichier. Pas de second `MapView` dans le `ScrollView`.

L’album est tenu pour en production, décision produit du 15 décembre 2026. Le code de cette branche met encore les réactions à jour seulement en mémoire (`EventAlbumScreen`). L’accueil n’affiche des compteurs de réactions qu’après branchement de `set_album_post_reaction`.

## G. Détail des décisions

Le tableau « Décisions validées » fait foi. Ce qui suit précise le choix et ce qui a été écarté.

### G1 — Date de publication

Validé : colonne `events.published_at`, backfill = `created_at`, fenêtre nouveautés = 24 h glissantes.

Écarté : masquer le bandeau en attendant la colonne ; laisser `published_at` vide sur l’historique ; lire `updated_at`.

### G2 — Formule de l’indice

Validé : `0,40 V + 0,25 D + 0,20 T + 0,15 P`, plafonds logarithmiques selon le rayon, fenêtre aujourd’hui + demain, état insuffisant sous 3 événements géolocalisés sur 14 jours. Légendes : sous 35, 35–59, 60–79, 80+.

Écarté : la formule du brief avec 10 % de fraîcheur. Pas de série historique.

### G3 — Normalisation géographique

Validé : cellule 0,02°, rayons 5 / 20 / 40 / 80 km, lieu manuel prioritaire, pas de GPS précis dans les analytics ni dans `home_location`. Le snapshot reste le dernier centre valide.

Écarté : cellule 1 km, cellule 5 km, recalcul à chaque fix GPS.

### G4 — Structures SQL

Validé : `get_territory_overview`, `list_territory_memories`, `list_territory_pulse`. Pas de vue matérialisée, pas de cron, pas de table de feed. L’album est en production : les deux dernières fonctions peuvent lire `event_album_posts`.

Écarté : une seule RPC mélangeant tout, une table de cellules pré-calculées, une table de fil.

Exception G7 : table de pépite, voir ci-dessous.

### G5 — Lumo et défis

Validé : module masqué.

Écarté : afficher le flag s’il s’allume, créer des défis avec ou sans Lumo.

### G6 — Liste actuelle

Validé : conservée au lot 1, retirée seulement quand la carte rejoue les mêmes filtres.

La carte « Ça bouge près de chez toi » actuelle reste le CTA de commune. Le pouls ne reprend pas ce composant.

Écarté : retrait dès le lot 1, conservation définitive, repli derrière un lien.

### G7 — Persistance de la pépite

Validé : table serveur, comptes connectés seulement, même révélation sur plusieurs appareils, un remplacement si l’événement disparaît.

Écarté : AsyncStorage seul, invités inclus, synchro différée.

### G8 — Radar

Validé, choix délégué : image Mapbox statique en cache par cellule, marqueurs superposés, sans gestes, carte complète au CTA.

Écarté : aperçu sans tuile, second `MapView` interactif, `MapView` figé dans le scroll.

### G9 — Flag

Validé : `EXPO_PUBLIC_FEATURE_HOME_TERRITORY` éteint par défaut. Modules vides masqués même flag allumé.

Écarté : flag allumé au merge, remplacement direct sans flag.

---

## Hors de ce lot

- Modification de `list_map_viewport`.
- Branchement UI de `set_album_post_reaction` s’il n’est pas déjà livré sur la branche d’implémentation. L’album est considéré en production.
- Discovery Engine, check-in, boutique, missions.
- Illustrations finales (territoire, cadeau fermé, cadeau ouvert) : à commander, absentes du dépôt.
- Mesure réelle de l’indice sur des cellules de production : à faire en lecture seule après accord, pour calibrer G2.
