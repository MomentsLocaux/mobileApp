# Notifications V2 — Tickets

Plan source : [NOTIFICATIONS_V2.md](./NOTIFICATIONS_V2.md) (21 décembre 2026).

Préfixe : `NOTIF-*`. Périmètre d’intégration : `NV2-MOB` (mobile + Supabase) et `NV2-WEB` (console). Les identifiants restent locaux : aucun ticket Jira n’est créé par ce fichier.

Règles :

- Le mobile porte les préférences et la découverte. Supabase calcule les sélections et arbitre les envois. La console porte seule les commandes administratives.
- Une seule série de changements SQL, dans `mobileApp`. Ne pas dupliquer les migrations historiques de la console.
- Migrations additives. Relire SQL, droits et politiques (Supabase Security Architect). Aucune application sans validation humaine. Sauvegarde et retour arrière préparés avant apply.
- 1 ticket = 1 branche = 1 diff contrôlé. Un lot qui touche les deux dépôts se découpe : SQL et mobile dans `mobileApp`, écran console dans `MomentsLocaux---Moderation-WebConsole`.
- Les envois V2 restent en pause tant que les clients compatibles ne sont pas disponibles et qu’un accord humain de généralisation n’est pas donné.
- Ne pas réactiver le traitement instantané des imports.

Surfaces déjà présentes, à étendre et non à dupliquer :

- Réglages : `app/(tabs)/settings/notifications.tsx` (rayon 5/10/25/50/100, budget 1/2/3/5, silence, rythme jour/jeudi, séjour, proximité, marketing).
- Préférences : `src/services/preferences.service.ts` (`notify_frequency` normalisé `daily` | `weekly`, défaut client hebdomadaire, `notify_radius_km` 25, `max_push_per_day` 3, silence 22 h–8 h).
- Onboarding : `src/screens/onboarding/OnboardingScreen.tsx`, `src/components/onboarding/OnboardingPermissionsStep.tsx`.
- Réception : `src/screens/notifications/NotificationsInboxScreen.tsx`, `src/utils/notification-routing.ts`, `src/hooks/usePushNotifications.ts`, `supabase/functions/push-dispatch`.
- Le SQL historique traite encore `notify_frequency = 'instant'` (`20260722_notifications_delivery_hardening.sql`, `20260730_preference_center_push_enforcement.sql`, `20260801_push_p0_live_proximity.sql`, `20260911_cover_quota_and_suggest_organizer.sql`). Le contrat V2 retire cet envoi.

## Traçabilité des 23 règles

| Règle | Ticket |
|---|---|
| 1 Quotidien, hebdomadaire ou arrêt. Aucun envoi à la publication par lot | NOTIF-003, NOTIF-005 |
| 2 Hebdomadaire présélectionné. Instantané converti sans réactiver les préférences coupées | NOTIF-003 |
| 3 Calcul à 18 h, heure de Paris, chaque jour ou le jeudi. Deux changements d’heure | NOTIF-005 |
| 4 Nouveautés et événements imminents, comptés une seule fois | NOTIF-004 |
| 5 Rayon domicile 25 km, choix 5/10/25/50/100 | NOTIF-003, NOTIF-004 |
| 6 Total réel, 20 cartes par territoire, liste et carte après la revue | NOTIF-006 |
| 7 Score domicile /100 et départage stable | NOTIF-004 |
| 8 Zéro, un ou plusieurs résultats | NOTIF-006, NOTIF-009 |
| 9 Domicile modifié seulement par une action explicite | NOTIF-002 |
| 10 Séjour proposé à l’onboarding, réversible, inactif par défaut | NOTIF-003, NOTIF-007 |
| 11 Position seulement si déjà autorisée. Aucun historique de déplacements | NOTIF-007 |
| 12 Deux observations à plus de 50 km, espacées d’au moins deux heures | NOTIF-007 |
| 13 Zone privée 24 h, effacement au retour et au retrait du consentement | NOTIF-007 |
| 14 Une notification, deux sections en séjour | NOTIF-005, NOTIF-007 |
| 15 Découpage 15 km : en cours, aujourd’hui, demain, après-demain, reste des sept jours | NOTIF-004, NOTIF-007 |
| 16 Repli domicile. Aucun envoi sans territoire utilisable | NOTIF-005, NOTIF-007 |
| 17 Proximité 500 m, regroupée et plafonnée | NOTIF-008 |
| 18 Plafond 3, un ticket Expo accepté compte une fois | NOTIF-009 |
| 19 Silence 22 h–8 h pour les nouveaux comptes. Réglages existants préservés | NOTIF-003, NOTIF-009 |
| 20 Reprise : recalcul, revalidation, abandon du périmé, échelonnement | NOTIF-009 |
| 21 Refus global prioritaire. Dérogations nommées | NOTIF-009 |
| 22 Marketing séparé. Comptes internes seuls à déroger en test | NOTIF-010 |
| 23 Simulation, volontaires, accord humain, pilotage web | NOTIF-011, NOTIF-012 |

---

## NV2-MOB — Mobile et serveur

### ID: NOTIF-001

Titre: Plan et contrat d’intégration Notifications V2

Priorité: P0

Périmètre: NV2-MOB

Source: NOTIFICATIONS_V2.md, décisions 1–23, précautions de déploiement

Responsable / agent recommandé: Product Owner MVP, Supabase Security Architect, Mobile Reliability Engineer

Type d'action: Contrat, sans changement de comportement

Fichiers probablement concernés:

- `project-management/roadmap/NOTIFICATIONS_V2.md`
- `project-management/roadmap/NOTIFICATIONS_V2_TICKETS.md`
- `infra/runbooks/PUSH_NOTIFICATIONS.md`
- inventaire des tâches `pg_cron` et du déclencheur de publication dans `supabase/migrations/`

Description: Figer le contrat avant le premier changement SQL. Comparer la base cible avec les migrations des deux dépôts. Inventorier le déclencheur de publication, les tâches historiques de 7 h UTC et le chemin `instant`. Confirmer qu’une seule série SQL vivra dans `mobileApp`, que les envois V2 restent en pause, et que les clients anciens ne sont pas réactivés sur un envoi à la publication.

Critères d'acceptation:

- Inventaire écrit : déclencheur de publication, crons, fonction Edge `push-dispatch`, colonnes de préférences déjà en production
- Écart explicite entre le client (plus d’`instant`) et le SQL (chemin `instant` encore présent)
- Liste des tickets NOTIF-002 à NOTIF-012 et de leur dépôt
- Aucune migration appliquée dans ce ticket

Commandes de vérification: revue du document et des migrations citées, sans `supabase db push`

Risques: Repartir d’un cron ou d’un déclencheur historique et réactiver l’envoi à l’import

Dépendances: Aucune

Branche Git recommandée: `docs/notif-001-integration-contract`

---

### ID: NOTIF-002

Titre: Domicile protégé

Priorité: P0

Périmètre: NV2-MOB

Source: Règle 9

Responsable / agent recommandé: Mobile Reliability Engineer, Supabase Security Architect

Type d'action: Mobile + garde serveur

Fichiers probablement concernés:

- `src/screens/profile/ProfileEditScreen.tsx`
- service de profil / mise à jour du domicile
- politique ou RPC qui refuse l’écriture du domicile hors action explicite
- tests de non-régression connexion, changement de compte, arrêt des alertes

Description: Le domicile n’est modifié que par une action explicite de la personne (profil ou équivalent déjà prévu). La position GPS, l’ouverture de l’app, le séjour et l’arrêt des alertes ne l’écrasent pas. Le changement de compte ne réutilise pas le domicile précédent.

Critères d'acceptation:

- Connexion, changement de compte et arrêt des alertes laissent le domicile inchangé
- Un correctif de position ou un recalcul de sélection ne écrit pas le profil
- Deux comptes sur le même appareil conservent chacun leur domicile
- Revue SQL si une garde serveur est ajoutée, validation humaine avant apply

Commandes de vérification: `npm run typecheck`, `npm run lint`, parcours manuel connexion / changement de compte / coupure des alertes

Risques: Effacer un domicile saisi, ou empêcher la modification explicite dans le profil

Dépendances: NOTIF-001

Branche Git recommandée: `feat/notif-002-protected-home`

---

### ID: NOTIF-003

Titre: Options et consentements

Priorité: P0

Périmètre: NV2-MOB

Source: Règles 1, 2, 5, 10, 19

Responsable / agent recommandé: Mobile Reliability Engineer, UX/UI Guardian

Type d'action: Mobile UI + préférences

Fichiers probablement concernés:

- `app/(tabs)/settings/notifications.tsx`
- `src/services/preferences.service.ts`
- `src/screens/onboarding/OnboardingScreen.tsx`
- `src/components/onboarding/OnboardingPermissionsStep.tsx`

Description: Proposer quotidien, hebdomadaire ou arrêt. Présélectionner l’hebdomadaire à l’onboarding. Convertir toute valeur `instant` héritée en hebdomadaire sans réactiver une préférence déjà coupée (`push_enabled`, alertes de territoire, marketing, séjour, proximité). Conserver le rayon 25 km par défaut et les choix 5, 10, 25, 50, 100 km. Proposer le séjour à l’onboarding, choix réversible, désactivé par défaut. Silence 22 h–8 h pour les nouveaux comptes seulement. Préserver les réglages de silence déjà enregistrés.

Critères d'acceptation:

- Inscription : hebdomadaire présélectionné, séjour off, silence 22 h–8 h
- Refus global : aucun envoi de territoire, de séjour, de proximité ni de marketing
- Ancienne préférence coupée reste coupée après conversion de `instant`
- Ancien silence personnalisé inchangé
- Arrêt disponible sans supprimer le domicile (NOTIF-002)

Commandes de vérification: `npm run typecheck`, `npm run lint`, parcours inscription, refus, compte ancien

Risques: Réactiver des alertes au moment de la conversion. Écraser un silence choisi

Dépendances: NOTIF-002

Branche Git recommandée: `feat/notif-003-consent-options`

---

### ID: NOTIF-004

Titre: Sélection géographique et score

Priorité: P0

Périmètre: NV2-MOB

Source: Règles 4, 5, 7, 15

Responsable / agent recommandé: Supabase Security Architect

Type d'action: Supabase migration (additive) + fonction de sélection

Fichiers probablement concernés:

- `supabase/migrations/YYYYMMDD_notif_v2_selection.sql` (série unique, pas de copie console)
- jeu de données déterministe et script de comparaison dans `supabase/tests/` ou `supabase/diagnostics/`

Description: Calculer la sélection domicile dans le rayon choisi (défaut 25 km). Distinguer nouveautés et événements imminents. Un événement qui satisfait les deux critères compte une fois. Score domicile sur 100 : thèmes 35, distance 25, imminence 20, popularité 10, fraîcheur 10. Diversifier les catégories. Stabiliser les égalités par une clé déterministe documentée. Dans un rayon de 15 km, classer en cours, aujourd’hui, demain, après-demain, puis le reste des sept jours, quelle que soit la date de publication. La sélection séjour (règle 15) réutilise ce découpage dans NOTIF-007.

Critères d'acceptation:

- Jeu déterministe : mêmes entrées, même ordre, mêmes scores
- Doublon nouveauté + imminence compté une seule fois
- Rayon 5/10/25/50/100 respecté
- Diversification visible sur un jeu qui sinon saturerait une catégorie
- Aucune coordonnée d’un autre compte lisible par un client
- Migration validée humainement avant apply

Commandes de vérification: script SQL du jeu déterministe, revue RLS

Risques: Fuite de sélection entre comptes. Score instable d’un passage à l’autre

Dépendances: NOTIF-003

Branche Git recommandée: `feat/notif-004-geo-score`

---

### ID: NOTIF-005

Titre: Calcul périodique et instantané de la sélection

Priorité: P0

Périmètre: NV2-MOB

Source: Règles 1, 3, 8, 14, 16

Responsable / agent recommandé: Supabase Security Architect

Type d'action: Supabase cron + retrait du chemin instantané

Fichiers probablement concernés:

- suite de la série SQL NOTIF-004
- tâches `pg_cron` de sélection (18 h Europe/Paris)
- retrait ou neutralisation du fan-out à la publication pour le récapitulatif V2
- `infra/runbooks/PUSH_NOTIFICATIONS.md`

Description: Calculer la sélection à 18 h, heure de Paris : chaque jour pour le quotidien, le jeudi pour l’hebdomadaire. Aucun envoi à la publication par lot et aucune réactivation du traitement instantané des imports. Une relance du calcul ne produit pas un second envoi. Zéro résultat ne crée rien. Un résultat ouvre ensuite la fiche. Plusieurs résultats ouvrent le récapitulatif. En séjour, une seule notification porte deux sections issues de deux sélections. Sans territoire utilisable, aucun envoi. Le repli domicile est celui de NOTIF-007.

Critères d'acceptation:

- Passage quotidien et passage du jeudi vérifiés
- Les deux changements d’heure Europe/Paris tombent bien à 18 h locale
- Relance : pas de double envoi
- Publication par lot : aucune notification de récapitulatif
- 0 résultat : aucune ligne d’envoi

Commandes de vérification: horloge de test ou timestamps injectés, revue du déclencheur de publication

Risques: Cron historique 7 h UTC encore actif. Double envoi si l’ancien buffer `daily|weekly` et le nouveau calcul coexistent

Dépendances: NOTIF-004

Branche Git recommandée: `feat/notif-005-periodic-selection`

---

### ID: NOTIF-006

Titre: Écran de revue, liste et carte

Priorité: P0

Périmètre: NV2-MOB

Source: Règles 6 et 8

Responsable / agent recommandé: Mobile Reliability Engineer, UX/UI Guardian

Type d'action: Mobile UI + routage

Fichiers probablement concernés:

- écran de récapitulatif personnalisé (à créer sous `src/screens/notifications/` ou route dédiée)
- `src/screens/notifications/NotificationsInboxScreen.tsx`
- `src/utils/notification-routing.ts`
- `src/services/notifications.service.ts`

Description: Afficher le total réel. Proposer jusqu’à 20 cartes par territoire. Donner accès à la liste complète et à la carte, y compris après la revue. Zéro résultat n’ouvre pas cet écran. Un seul résultat ouvre la fiche événement. Plusieurs résultats ouvrent le récapitulatif depuis le push et depuis la boîte de réception. Retirer un événement de la sélection met à jour le total sans inventer de carte.

Critères d'acceptation:

- Jeux 0, 1, 20 et 54 résultats
- 54 : total affiché 54, 20 cartes sur le territoire concerné, liste complète accessible
- Après la revue, liste et carte restent accessibles
- Retrait d’un événement : total et cartes cohérents
- Push et boîte de réception aboutissent au même écran
- `npm run typecheck` et `npm run lint`

Risques: Plafonner l’affichage du total à 20. Perdre la destination au froid (deep link avant navigation)

Dépendances: NOTIF-005

Branche Git recommandée: `feat/notif-006-recap-list-map`

---

### ID: NOTIF-007

Titre: Séjour privé

Priorité: P0

Périmètre: NV2-MOB

Source: Règles 10, 11, 12, 13, 14, 15, 16

Responsable / agent recommandé: Mobile Reliability Engineer, Supabase Security Architect, GDPR / Store Compliance Officer

Type d'action: Mobile localisation + sélection serveur éphémère

Fichiers probablement concernés:

- `src/components/onboarding/OnboardingPermissionsStep.tsx`
- `app/(tabs)/settings/notifications.tsx` (séjour déjà exposé via `notify_travel`)
- collecte de position au premier plan et en arrière-plan
- suite SQL : zone privée approximative, sans historique de déplacements

Description: Le séjour est un choix réversible, inactif par défaut. Lire la position au premier plan et en arrière-plan seulement si l’usage est déjà autorisé. Ne conserver aucun historique de déplacements. Déclarer un séjour seulement après deux observations cohérentes à plus de 50 km du domicile, espacées d’au moins deux heures. Un passage en train ne suffit pas. La zone privée est approximative et expire après 24 h sans confirmation. L’effacer au retour et au retrait du consentement. En séjour, une seule notification porte deux sections et deux sélections : domicile (score NOTIF-004) et séjour dans 15 km (en cours, aujourd’hui, demain, après-demain, puis le reste des sept jours, toute date de publication). Sans position valable, revenir au domicile. Sans territoire utilisable, aucun envoi.

Critères d'acceptation:

- Trajet unique ou observations trop rapprochées : pas de séjour
- Deux observations valides : une zone, deux sections, une notification
- Expiration 24 h, retour au domicile et retrait de l’accord : zone effacée, domicile intact
- Refus de permission : pas de lecture, repli domicile
- Aucune trace de déplacement relisible par le client ou par un autre compte
- Le GPS n’écrit pas le profil

Commandes de vérification: tests des seuils (distance, délai, expiration), revue RLS, parcours accord retiré

Risques: Conserver une trace, élargir la permission, écraser le domicile

Dépendances: NOTIF-002, NOTIF-003, NOTIF-004

Branche Git recommandée: `feat/notif-007-private-stay`

---

### ID: NOTIF-008

Titre: Proximité regroupée

Priorité: P0

Périmètre: NV2-MOB

Source: Règle 17

Responsable / agent recommandé: Supabase Security Architect, Mobile Reliability Engineer

Type d'action: Règle d’envoi serveur + consentement mobile existant

Fichiers probablement concernés:

- `notify_proximity_live` dans `app/(tabs)/settings/notifications.tsx`
- suite SQL et chemin déjà amorcé par `20260801_push_p0_live_proximity.sql`
- file d’arbitrage NOTIF-009

Description: Alerte de proximité seulement avec accord, à 500 m, pour un événement en cours ou dans les deux heures. Regrouper les événements concurrents. Filtrer par thèmes. Espacer de trois heures. Limiter à deux alertes par jour, comptées dans le plafond global. Éviter les doublons pendant 24 h. Deux requêtes simultanées ne produisent pas deux envois.

Critères d'acceptation:

- Sans accord : aucun envoi
- Seuil 500 m et fenêtre « en cours ou moins de deux heures » respectés
- Regroupement, thèmes, espacement 3 h, maximum 2/jour, anti-doublon 24 h
- Deux requêtes simultanées : un seul envoi accepté
- Une proximité périmée n’est pas reprise (contrat de reprise : NOTIF-009)

Commandes de vérification: tests de seuils et de concurrence

Risques: Dépasser le plafond global. Doublon avec le récapitulatif du même événement

Dépendances: NOTIF-007, NOTIF-009

Branche Git recommandée: `feat/notif-008-grouped-proximity`

---

### ID: NOTIF-009

Titre: Arbitrage, file et suivi Expo

Priorité: P0

Périmètre: NV2-MOB

Source: Règles 8, 18, 19, 20, 21

Responsable / agent recommandé: Supabase Security Architect, Mobile Reliability Engineer

Type d'action: File serveur + Edge `push-dispatch`

Fichiers probablement concernés:

- `supabase/functions/push-dispatch/index.ts`
- suite SQL : file, quota, silence, dérogations, journal d’acceptation Expo
- `infra/runbooks/PUSH_NOTIFICATIONS.md`

Description: Plafond de 3 par défaut, choix 1, 2, 3 ou 5. Compter une notification acceptée par Expo une seule fois, même si plusieurs appareils reçoivent le ticket. Silence 22 h–8 h locales pour les nouveaux comptes. Le refus global prime sur le silence et sur le quota. Dérogations aux deux limites : sécurité urgente, annulation ou modification imminente d’un événement enregistré. Dérogation au quota seul : messages, mentions, décisions sur contributions. À la reprise après silence ou pause : recalculer les récapitulatifs, revalider rappels et campagnes, grouper les interactions, abandonner la proximité périmée, échelonner les reprises. Un ticket Expo accepté ne prouve pas la réception sur le téléphone.

Critères d'acceptation:

- Concurrence : un seul débit du quota par envoi accepté
- Silence, refus global, erreur Expo et reprise couverts
- Multi-appareils : un seul comptage
- Dérogations limitées à la liste ci-dessus
- Reprise : récap recalculé, proximité périmée absente, pas de rafale

Commandes de vérification: tests de concurrence, cas silence / refus / erreur / reprise, logs Edge sans coordonnées

Risques: Compter par appareil. Laisser partir une file périmée d’un coup. Contourner le refus global

Dépendances: NOTIF-003

Branche Git recommandée: `feat/notif-009-arbitration-expo`

---

### ID: NOTIF-010

Titre: Marketing et comptes internes

Priorité: P1

Périmètre: NV2-MOB

Source: Règle 22

Responsable / agent recommandé: Supabase Security Architect

Type d'action: Garde serveur

Fichiers probablement concernés:

- suite SQL et `push-dispatch`
- `notify_marketing` déjà présent dans `src/services/preferences.service.ts` et les réglages

Description: Le marketing repose sur un accord séparé, inactif par défaut. Les exclusions sont appliquées côté serveur même si l’interface ne les expose pas. Seuls les comptes internes explicitement autorisés peuvent déroger aux horaires et aux quotas pendant les tests. Un compte ordinaire ne peut pas se déclarer interne.

Critères d'acceptation:

- Compte sans accord marketing : aucun envoi marketing, y compris par appel direct de la file
- Compte interne non autorisé : horaires et quotas inchangés
- Compte interne autorisé : dérogation limitée aux tests, journalisée
- Le refus global continue de primer

Commandes de vérification: trois comptes (refus, accord, interne) contre la fonction d’envoi

Risques: Liste interne modifiable par le client. Oublier l’exclusion si l’écran marketing est absent

Dépendances: NOTIF-009

Branche Git recommandée: `feat/notif-010-marketing-internal`

---

## NV2-WEB — Console

### ID: NOTIF-011

Titre: Console de simulation et de suivi

Priorité: P0

Périmètre: NV2-WEB, RPC définies dans la série SQL `mobileApp`

Source: Règles 22 et 23, précaution 3

Responsable / agent recommandé: Supabase Security Architect pour les RPC, équipe console pour l’écran

Type d'action: RPC lecture / simulation sans écriture d’envoi + page console

Fichiers probablement concernés:

- RPC dans la série SQL `mobileApp` (aucun duplicata dans la console)
- `MomentsLocaux---Moderation-WebConsole/src/pages/marketing/NotificationJournal.tsx`
- `MomentsLocaux---Moderation-WebConsole/src/pages/marketing/CampaignsPage.tsx`
- garde de rôle admin existante

Description: Permettre de simuler une sélection et de suivre ouvertures et erreurs, sans écrire de notification et sans afficher de coordonnées privées. Le pilotage est web uniquement. Les droits admin existants s’appliquent. Le simulateur ne contourne pas le refus global ni les exclusions marketing.

Critères d'acceptation:

- Un non-admin n’ouvre pas l’écran ni la RPC
- Une simulation ne crée aucune ligne d’envoi et ne contacte pas Expo
- Aucune coordonnée privée dans la réponse, les journaux ou l’interface
- Ouvertures et erreurs visibles pour les envois réels déjà journalisés
- Deux dépôts, deux diffs : SQL dans `mobileApp`, UI dans la console

Commandes de vérification: appel RPC avec et sans droit, contrôle qu’aucune notification n’est insérée, revue d’écran

Risques: Réutiliser un bouton de campagne qui envoie pour de vrai. Afficher la zone de séjour

Dépendances: NOTIF-005, NOTIF-009, NOTIF-010

Branche Git recommandée: `feat/notif-011-simulation-console` (une branche par dépôt)

---

## Recette

### ID: NOTIF-012

Titre: Recette et déploiement progressif

Priorité: P0

Périmètre: NV2-MOB et NV2-WEB

Source: Règle 23, précautions de déploiement 1–6

Responsable / agent recommandé: QA Lead, Release Manager, Mobile Reliability Engineer

Type d'action: Recette et procédure, sans élargir l’audience sans accord

Fichiers probablement concernés:

- `infra/runbooks/PUSH_NOTIFICATIONS.md`
- preuve de recette dans `mobileApp/audits/` ou note de lot datée
- checklist de pause / reprise des tâches

Description: Vérifier sur une base isolée que deux comptes ne lisent pas leurs sélections, que le simulateur n’écrit rien et que le GPS ne modifie pas le profil. Mettre les clients compatibles à disposition avant toute activation. Maintenir les envois V2 en pause. Tester la révocation de chaque consentement et l’impossibilité de contourner le refus général. Puis, sur volontaires seulement : réception, navigation à froid, absence de doublons, heures locales, alertes urgentes, iOS et Android. Un ticket Expo accepté ne prouve pas la réception. Le passage aux comptes éligibles exige une décision explicite. Sur incident : suspendre tâches et diffusion, conserver le journal, examiner la file avant reprise.

Critères d'acceptation:

- Matrice iOS et Android : Pass / Fail pour les règles 1–23
- Volontaires identifiés, pause confirmée avant le test, accord humain archivé avant généralisation
- Procédure de retour arrière écrite et applicable
- Contrôle du retour arrière exécuté au moins une fois sur la base isolée

Commandes de vérification: recette appareil, contrôles SQL d’isolation, journal Expo distingué de la réception réelle

Risques: Activer les crons avant les clients. Traiter un accusé Expo comme une preuve de réception

Dépendances: NOTIF-001 à NOTIF-011

Branche Git recommandée: `docs/notif-012-rollout-checklist`

---

## Ordre

```
NOTIF-001
    ↓
NOTIF-002 → NOTIF-003 → NOTIF-004 → NOTIF-005 → NOTIF-006
                ↓            ↓
                ↓         NOTIF-007
                ↓            ↓
            NOTIF-009 → NOTIF-008
                ↓
            NOTIF-010
                ↓
NOTIF-005 + 009 + 010 → NOTIF-011
                ↓
            NOTIF-012
```
