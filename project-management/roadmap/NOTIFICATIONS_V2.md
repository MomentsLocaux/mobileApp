# Moments Locaux · Notifications V2

Plan du 21 décembre 2026 · Décisions produit validées · Mise en service soumise à validation humaine

## Périmètre et responsabilité

Le mobile porte les préférences et la découverte. Supabase calcule les sélections et arbitre les envois. La console web porte seule les commandes administratives. Les deux dépôts partagent la même base. Une seule série de changements SQL doit être examinée, sans dupliquer les migrations historiques de la console.

Les références NOTIF ci-dessous sont des identifiants de travail locaux. Aucun ticket Jira n'est présumé créé. Le détail des lots est dans [NOTIFICATIONS_V2_TICKETS.md](./NOTIFICATIONS_V2_TICKETS.md). Le ticket d'intégration mobile et serveur NV2-MOB relève du Mobile Reliability Engineer et du Supabase Security Architect pour les changements SQL, la confidentialité, les RPC et la fonction Edge. NV2-WEB couvre la console.

## Décisions et critères de recette

| N° | Règle à vérifier |
|---|---|
| 1 | Proposer quotidien, hebdomadaire ou arrêt. Aucun envoi à la publication par lot. |
| 2 | Présélectionner hebdomadaire dans l'onboarding. Convertir instantané en hebdomadaire sans réactiver les préférences coupées. |
| 3 | Calculer à 18 h de Paris, chaque jour ou le jeudi. Tester les deux changements d'heure. |
| 4 | Distinguer nouveautés et événements imminents. Compter une seule fois les événements qui satisfont les deux critères. |
| 5 | Rayon domicile de 25 km par défaut. Choix de 5, 10, 25, 50 ou 100 km. |
| 6 | Afficher le total réel, proposer jusqu'à 20 cartes par territoire et donner accès à la liste complète et à la carte, y compris après la revue. |
| 7 | Score domicile sur 100. Thèmes 35, distance 25, imminence 20, popularité 10, fraîcheur 10. Diversifier les catégories et stabiliser les égalités. |
| 8 | Zéro résultat ne déclenche rien. Un résultat ouvre la fiche. Plusieurs ouvrent le récapitulatif personnalisé depuis le push et la boîte de réception. |
| 9 | Seule une action explicite modifie le domicile. Ni GPS, ni arrêt des alertes ne l'écrasent. |
| 10 | Proposer le séjour pendant l'onboarding, choix réversible et désactivé par défaut. |
| 11 | Position au premier plan et en arrière-plan seulement si déjà autorisé pour cet usage. Aucun historique de déplacements. |
| 12 | Deux observations cohérentes à plus de 50 km du domicile, espacées d'au moins deux heures. Un passage en train ne suffit pas. |
| 13 | Une zone privée approximative expire après 24 h sans confirmation. Effacement au retour et au retrait du consentement. |
| 14 | Une seule notification. Deux sections et deux sélections distinctes en séjour. |
| 15 | Dans un rayon de 15 km, distinguer en cours, aujourd'hui, demain et après-demain, puis le reste des sept jours. Toute date de publication. |
| 16 | En l'absence de position valable, revenir au domicile. Sans territoire utilisable, aucun envoi. |
| 17 | Alerte de proximité sur accord, à 500 m, en cours ou dans les deux heures. Regrouper, filtrer par thèmes, espacer de trois heures, limiter à deux par jour dans le plafond global, éviter les doublons pendant 24 h. |
| 18 | Plafond de 3 par défaut, choix de 1, 2, 3 ou 5. Compter une notification acceptée par Expo une seule fois, même sur plusieurs appareils. |
| 19 | Silence de 22 h à 8 h locales pour les nouveaux comptes. Préserver les réglages existants. |
| 20 | Reporter avec nouveau calcul des récaps, revalider les rappels et campagnes, grouper les interactions, abandonner la proximité périmée. Échelonner les reprises. |
| 21 | Le refus global prime. Sécurité urgente et annulation ou modification imminente d'un événement enregistré peuvent déroger aux deux limites. Messages, mentions et décisions sur contributions dérogent au quota seul. |
| 22 | Marketing sur accord séparé, inactif par défaut. Seuls les comptes internes autorisés peuvent déroger aux horaires et quotas pendant les tests. |
| 23 | Simuler, tester sur volontaires, vérifier les ouvertures et les erreurs, puis obtenir un accord humain avant généralisation. Pilotage web uniquement. |

## Ordre des travaux

| Lot | Livrable | Dépendances et preuve attendue |
|---|---|---|
| NOTIF-001 | Plan et contrat d'intégration | Ce document, inventaire des tâches existantes |
| NOTIF-002 | Domicile protégé | Tester connexion, changement de compte, arrêt des alertes |
| NOTIF-003 | Options et consentements | 002. Tester inscription, refus et anciennes préférences |
| NOTIF-004 | Sélection géographique et score | 003. Comparer les résultats à un jeu déterministe |
| NOTIF-005 | Calcul périodique et instantané de la sélection | 004. Contrôler relance, absence de double envoi et changement d'heure |
| NOTIF-006 | Écran, revue, liste, carte | 005. Tester 0, 1, 20, 54 résultats et retrait d'un événement |
| NOTIF-007 | Séjour privé | 002–004. Tester trajet, retour, expiration et accord retiré |
| NOTIF-008 | Proximité regroupée | 007 et 009. Tester seuils et deux requêtes simultanées |
| NOTIF-009 | Arbitrage, file et suivi Expo | 003. Tester concurrence, silence, refus, erreurs et reprise |
| NOTIF-010 | Marketing et comptes internes | 009. Vérifier les exclusions côté serveur même sans interface |
| NOTIF-011 | Console de simulation et de suivi | 005, 009, 010. Vérifier les droits et l'absence de coordonnées privées |
| NOTIF-012 | Recette et déploiement progressif | Tous. Validation sur appareils iOS et Android, contrôle du retour arrière |

## Précautions de déploiement

1. Comparer les définitions de la base cible avec les migrations des deux dépôts. Contrôler le déclencheur de publication, les tâches historiques de 7 h UTC et les clients mobiles anciens. Ne pas réactiver le traitement instantané des imports.
2. Faire relire les changements SQL, les droits et les politiques par le responsable Supabase. Obtenir une validation humaine avant toute application. Préparer une sauvegarde et une procédure de retour à la version précédente.
3. Vérifier sur une base isolée que deux comptes ne peuvent pas lire leurs sélections respectives, que le simulateur n'écrit aucune notification et que le GPS ne modifie pas le profil.
4. Mettre à disposition les clients compatibles avant toute activation. Maintenir les envois V2 en pause. Tester la révocation de chaque consentement et l'impossibilité de contourner le refus général.
5. Sélectionner des comptes de test volontaires. Contrôler la réception, la navigation à froid, l'absence de doublons, les heures locales et les alertes urgentes. Un ticket Expo accepté ne prouve pas une réception sur le téléphone.
6. Obtenir une décision explicite pour le passage aux comptes éligibles. Sur incident, suspendre les tâches et la diffusion, conserver le journal et examiner les envois en attente avant toute reprise.

## Repères pour la revue

| Zone | Fichiers ou appels | Responsabilité |
|---|---|---|
| Application | `OnboardingPermissionsStep`, `app/(tabs)/settings/notifications.tsx`, `PreferencesService` | Fréquence, fuseau, consentements et compatibilité avec l'ancienne base |
| Position | `useProximityAlerts`, `ProximityAlertService`, `nv2_observe` | Observation approximative du séjour, position fine uniquement pour la proximité autorisée |
| Parcours | `src/utils/notification-routing.ts`, `app/notifications/digest.tsx`, `ProposalsScreen` | Accès au récapitulatif du destinataire par identifiant, sans liste d'UUID dans le push |
| Serveur | [Scripts de revue](../../supabase/review/notifications-v2/) | 01 droits et données, 02 sélection, 03 arbitrage, 04 campagnes, 05 automatisations, 06 console, 07 planification séparée |
| Envoi | [push-dispatch](../../supabase/functions/push-dispatch/) | Appel signé, réservation par notification, tickets Expo puis reçus, signalement des appareils invalides |
| Backoffice | Dépôt `MomentsLocaux---Moderation-WebConsole`, route `/moderation/marketing/control` | Pilotage dans Marketing, simulation pour un volontaire, journal, historique des actions et contrôles de diffusion |

### Contrat des deux clients

- Le mobile appelle `nv2_digest(p_id)` avec la session du destinataire. Une réponse contient la période et des éléments classés avec identifiant, territoire, groupe et score. Un contenu retiré est écarté avant la revue. Les anciennes notifications restent routées par leur format initial.
- Le serveur peut demander une observation via `nv2_observe` uniquement pour le titulaire connecté. Les deux autorisations de séjour et de proximité restent indépendantes. Le téléphone transmet la zone de séjour arrondie au centième de degré.
- La console appelle `nv2_console` avec les actions `overview`, `simulate`, `tester` et `mode`. La simulation ne crée ni récapitulatif ni push. Les mutations requièrent un administrateur. Une autorisation de mise en service distincte est nécessaire pour passer en diffusion générale.
- L'Edge Function requiert les fonctions `nv2_claim`, `nv2_finish`, `nv2_pending_receipts` et `nv2_receipts`. Ne pas déployer cette version isolément. L'ouverture est mesurée par `nv2_open` en respectant le refus de mesure.
- Les scripts 01 à 06 ont été appliqués ensemble sous la version `20261221142708`. Le script 07 a été appliqué séparément sous la version `20261221142859`. Les sources restent dans le dossier de revue. Ne pas les rejouer sur la production.

### Hypothèses d'implémentation à contrôler pendant la recette

- Domicile, imminence sur 24 h ou sept jours suivant la fréquence, répétition bloquée pendant 48 h dans le même groupe. La popularité atteint 10 points à dix mentions J’aime. Chaque résultat supplémentaire de la même catégorie perd trois points de classement, plafonnés à quinze.
- Séjour, deux observations à moins de 15 km l'une de l'autre. Priorité au séjour lorsqu'une sortie appartient aux deux territoires. Sans mise à jour système, la confirmation peut attendre la prochaine ouverture.
- Changement imminent dans les 24 h. Le champ `cancelled_at` nécessite un renseignement explicite par le système source. L'archivage seul ne vaut pas annulation.
- Les reports expirent au bout de 24 h. Une reprise à la fois par compte est prévue toutes les cinq minutes. Le retour Expo reste une information de transport.
- Une vérification toutes les cinq minutes applique l'heure de Paris aux récapitulatifs et le dernier fuseau déclaré par le téléphone aux heures de silence. La première version simule un volontaire à la fois avec ses préférences actuelles.

### État et validations restantes

Le 21 décembre 2026, le serveur a été déployé sur `moments-locaux-prd`. Les 17 préférences instantanées sont passées à la fréquence hebdomadaire. Les deux anciennes tâches de récap sont désactivées. Le premier passage de `nv2-tick` à 15 h 30 de Paris a réussi sans générer de récap ni de livraison. Les cinq catégories V2 étaient alors en pause. La publication par lot ne déclenche aucun envoi instantané.

La fonction `push-dispatch` v20 a répondu HTTP 200 avec le résultat `skipped: missing` à une requête signée sans notification associée. Ce contrôle valide la liaison avec Postgres. La réception sur appareil reste à vérifier. Voir la [recette SQL](../../audits/notifications-v2/README.md).

Le 21 décembre 2026 à 15 h 32, heure de Paris, la diffusion générale a été autorisée et activée en production pour les récaps quotidien et hebdomadaire, la proximité, les modifications et annulations, et le marketing sur consentement. Les cinq changements figurent dans `nv2.audit`. Le déclencheur `trg_events_notify_fanout` reste désactivé et `nv2_claim` bloque les annonces immédiates de nouveaux événements. La simulation du jeudi 24 décembre à 18 h donne 13 sélections non vides, sans envoi de test.

Contrôles restant à effectuer après activation. Vérifier les permissions des RPC, la concurrence et les relances réseau, la durée de conservation des données dérivées, les changements de compte, la réception native, la remontée des annulations depuis le backoffice et la charge sur un volume d'import représentatif. Vérifier également l'arrêt des versions mobiles qui écrivent automatiquement le domicile. Les anciennes versions peuvent encore appeler la fonction historique.
