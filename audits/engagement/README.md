# Engagement quotidien · Lots 1 et 2

Suivi des [15 tickets](../../project-management/roadmap/ENGAGEMENT_QUOTIDIEN_JIRA.md) au 22 décembre 2026. Les branches locales sont cumulatives. Les changements mobiles, web et SQL doivent être publiés séparément.

## Lot 1

| Ticket | Implémentation | Validation complémentaire |
|---|---|---|
| ENG-001 | Mon territoire et Album déjà explicites dans les cinq profils EAS | Vérifier les binaires installés avec ENG-002 |
| ENG-006 | [Couverture et fraîcheur du catalogue](coverage.md), requête de diagnostic en lecture seule | Répéter sur les zones de lancement après les imports |
| ENG-007 | Nouveautés par compte, territoire et rayon, comparaison stable pendant la visite et mise à jour après passage en arrière-plan | Changer de zone, revenir depuis une fiche et tester un retrait entre affichage et ouverture |
| ENG-010 | Sonde de montage de l’accueil, reprise et actualisation | Mesure sur téléphones ci-dessous |
| ENG-012 | Créneau disponible ou estimation du rayon suivant après une recherche vide. Le signe + indique une liste plafonnée. Une requête supplémentaire part si aucun créneau local ne convient. | Comparer catalogue vide et panne. Vérifier le retour depuis la carte, avec et sans modification des filtres |
| ENG-015 | Routage, exclusion des annulations et comptage des sessions avec ajout postérieur à un récap ouvert par push | Recette sur volontaires uniquement, sans campagne générale |
| ENG-018 | Partage natif et page publique du site pour un événement publié, public et disponible | Tester le domaine réel avec et sans app, événement retiré, iOS et Android. Un menu ouvert ne prouve aucune réception |

## Lot 2

| Ticket | Implémentation | Validation complémentaire |
|---|---|---|
| ENG-003 | Écritures sérialisées et lots de 20, file locale limitée à 200 mesures, horodatage hors ligne accepté sur sept jours | Comparer deux jours de journaux sur compte de recette. Les invités sans session, les mesures avant restauration du compte et les anciennes files sans propriétaire sont exclus. Un changement de compte peut abandonner la file non envoyée |
| ENG-004 | Rapport administrateur dans Engagement du back-office. Jours complets de Paris, activité sur 30 jours et cohortes sur 83 jours. Chaque échéance requiert un recul suffisant et au moins 10 comptes | Contrôler le coût de la requête sur volumétrie réelle et la liste des comptes internes exclus |
| ENG-005 | Blocs de test en recette, chargements et impressions distincts. Saisie manuelle des agrégats AdMob et des coûts | Vérifier identifiants de production et refus de consentement. Comparer à période, plateforme et devise identiques. Les écarts incluent les refus de mesure |
| ENG-008 | Pépite stable, remplacement après annulation, pénalisation des répétitions sur sept jours | Deux appareils du même compte, changement de jour, absence de candidat |
| ENG-009 | Proposition d’ouvrir l’agenda après le premier ajout confirmé sur cet appareil. Reprise proposée pendant 15 minutes après connexion | Vérifier swipe et fiche, double appui, panne, retrait et redémarrage |
| ENG-014 | Annulation signalée dans l’agenda, itinéraire retiré de cette ligne, jusqu’à trois alternatives à 20 km et deux heures près | Actualiser après changement de lieu, conserver les autres favoris |
| ENG-016 | Album depuis les sorties terminées et invitation conditionnée aux droits | Contribution, validation côté web, visibilité puis signalement |
| ENG-017 | Rotation des souvenirs, actualisation, destinations des interactions et repli si retrait | Vérifier blocage, confidentialité, préférences sociales et retour arrière. Aucun nouveau push |

## Mise en service

Les quatre fichiers de [revue SQL](../../supabase/review/engagement/) ne sont pas déployés. Avant toute application, faire valider les scripts, les droits et le retour aux définitions précédentes. Vérifier sur une base de recette avec les schémas analytics, nv2 et PostGIS déjà installés.

1. Examiner dans l’ordre 03_collection.sql, 04_retention.sql, 07_overview.sql et 08_gem.sql. Le rapport est une nouvelle fonction à créer une seule fois.
2. Vérifier la collecte, le refus de mesure, les permissions administrateur, la correspondance des listes et le remplacement de la pépite. Le serveur précédent peut ignorer les nouvelles mesures.
3. Publier le site avec la configuration REST serveur, puis la console web et les versions mobiles candidates. Ne pas activer les notifications instantanées de création.
4. Comparer les retours des inscrits selon leur première session mesurée le jour de l’inscription. Les segments avec et sans ouverture de push ou impression publicitaire décrivent des associations. Un ajout ultérieur au récap peut viser une autre fiche. Une ouverture à froid avant restauration du compte peut manquer.

## Vérifications reproductibles

Depuis la racine mobile, lancer `npm run typecheck`, `npm test`, `npm run lint`, `npx expo config` et `node audits/engagement/analytics.cjs`. Pour `node audits/engagement/verify.cjs`, rendre disponibles @electric-sql/pglite et @electric-sql/pglite-postgis via NODE_PATH. Cette suite utilise une base éphémère avec données synthétiques. Elle ne contacte pas la production.

En recette, activer EXPO_PUBLIC_HOME_TIMING=true et relever les traces [home-timing] sur iPhone et Android intermédiaire, cache froid puis chaud, météo indisponible et pub lente. La sonde démarre au montage de l’écran. Compléter par un profilage natif du lancement et des images si imageBytes vaut null.

Pour les récaps, vérifier 0, 1, 20 et 54 résultats, liste et carte à froid puis à chaud, jeudi et quotidien à 18 h de Paris, changement de territoire, doublons, refus, silence et désactivations. Contrôler les ouvertures et les ajouts sans envoyer de campagne générale.
