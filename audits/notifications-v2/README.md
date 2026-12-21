# NOTIF-012 · Recette SQL de Notifications V2

Le 21 décembre 2026, les sept scripts de [revue SQL](../../supabase/review/notifications-v2/) ont été exécutés dans deux bases indépendantes en mémoire. Les 83 contrôles sont passés sur PostgreSQL 17.5 et sur PostgreSQL 19.0 avec PostGIS. Pendant cette recette isolée, le projet de production sous PostgreSQL 17.6 a été consulté en lecture seule. Le [journal de déploiement](../../project-management/roadmap/NOTIFICATIONS_V2.md#état-et-validations-restantes) décrit la mise en production ultérieure. Aucun envoi réel.

## Reproduire la recette

Depuis la racine de mobileApp, installer les dépendances dans un dossier temporaire séparé du projet. Les tests ne lisent pas le fichier d'environnement et ne demandent aucun identifiant.

```sh
lab=$(mktemp -d)
npm install --prefix "$lab" --no-package-lock --no-audit --no-fund --ignore-scripts @electric-sql/pglite@0.4.0 @electric-sql/pglite-postgis@0.0.2
NODE_PATH="$lab/node_modules" node audits/notifications-v2/verify.cjs
```

Pour la seconde passe, utiliser un autre dossier temporaire avec PGlite 0.6.3 et pglite-postgis 0.3.3. Le processus s'arrête à la première assertion en échec. La base est recréée à chaque lancement. Le fichier fixture.sql est réservé à cet environnement temporaire.

## Résultats et corrections

- **Proximité**. La première version renvoyait zéro pour tous les comptes pendant la pause du pilote. Le script 05 conserve désormais la fonction historique dans le schéma privé. Les comptes hors pilote gardent leur fonctionnement initial jusqu'à la validation générale. La fonction est reprise de la migration 20260801, dont le corps a été comparé à la fonction de production. Une sortie à 155 minutes donne une alerte avant et après migration pour un compte hors pilote, aucune pour le volontaire V2. Une deuxième détection ne crée pas de doublon.
- **Planification**. Le script 07 refuse la bascule si la file précédente contient encore des éléments. L'arrêt des anciens compteurs et la création du nouveau traitement forment une seule opération. Les tâches des rappels et des campagnes restent en place.
- **Consentement et diffusion**. Le contrôle de diffusion vérifie l'accord de mise en service au moment du traitement. Une campagne terminée ne repart pas. Les tests vérifient les refus des push et du marketing, les comptes autorisés, les droits de la console et le refus d'une lecture pour un autre destinataire.
- **Événements**. Une modification de lieu après annulation ne déclenche plus une seconde alerte de changement. Une sortie annulée est retirée de la liste et son rappel est écarté.
- **Reprises**. Les tests couvrent notamment les changements d'heure, le quota par notification multiappareil, un report avec sélection réduite à une seule sortie, le regroupement social, les tickets et reçus simulés, le retour au domicile et l'expiration de la zone privée.

## Avant toute mise en service

1. Contrôler sur la cible que la définition de proximité historique correspond encore à celle testée et que le schéma nv2 n'existe pas. Le script 05 déplace une fonction existante, il ne doit pas être rejoué seul. Conserver une sauvegarde et les anciennes définitions. Examiner la conversion des préférences instantanées avant la migration, car elle ne permettra pas de reconstituer ces choix depuis le seul champ de fréquence.
2. Préparer une fenêtre coordonnée pour les scripts 01 à 06 et la fonction Edge. Les nouvelles campagnes requièrent un accord marketing et sont initialement suspendues. Les reports et l'expiration physique des zones exigent le traitement périodique du script 07. Ne pas laisser un déploiement intermédiaire actif sans cette tâche. Les fichiers de revue ne sont pas dans les migrations automatiques.
3. Vérifier sur une instance Supabase de recette les dépendances réelles, les rôles, la concurrence entre sessions et la charge. L'environnement local simule les JWT, les appels HTTP, les tâches cron et la segmentation marketing. Il ne reproduit ni toutes les politiques et tous les déclencheurs historiques, ni les appels réseau, ni les verrous entre plusieurs connexions. Les tests de droits portent sur les nouvelles RPC et le schéma privé.
4. Confirmer la compatibilité des anciennes applications, la réception sur appareils volontaires et la navigation à froid. Contrôler les clients qui écrivent encore automatiquement le domicile. Garder la diffusion générale verrouillée jusqu'à validation. En cas d'incident, suspendre les nouvelles automatisations et rétablir les versions sauvegardées de façon coordonnée, après examen des envois déjà acceptés.

## NOTIF-013 · Historique des consentements

La migration `20261221145315` (script 08) est active sur `moments-locaux-prd`. Les 94 contrôles du script de recette passent sur les deux versions de PostgreSQL, dont 11 contrôles supplémentaires pour le journal. Le déploiement n’a généré aucune entrée pour les quatre réglages de proximité déjà actifs.

Le déclencheur sur `user_preferences` inscrit chaque changement effectif dans `nv2.consent_events` dans la même transaction. Une valeur initiale désactivée ne constitue pas un retrait. Les dates proviennent du serveur. L’état actuel reste dans les préférences. La suppression du profil supprime son historique. Le journal ne stocke aucune coordonnée.

Dans la console, ouvrir « Pilotage des notifications », puis « Consentements aux notifications » et saisir l’UUID du profil. Seul un administrateur actif peut consulter cette vue. La consultation porte sur tout l’historique, par pages de 50, indépendamment du filtre des statistiques.

### Textes 1.0

Les libellés de référence figurent dans les fichiers du commit mobile `5489423` aux emplacements suivants.

- Inscription, `src/components/onboarding/OnboardingPermissionsStep.tsx` · « En déplacement », « Actualités de Moments Locaux » et « Quand je passe à côté ».
- Paramètres, `app/(tabs)/settings/notifications.tsx` · « Adapter mes suggestions en déplacement », « Actualités et offres de Moments Locaux » et « Moments en cours / bientôt près de moi ».

L’origine, la version du texte et la version de l’application sont déclarées par le client. Les anciennes versions peuvent laisser ces informations inconnues. À chaque changement des textes, conserver la référence des nouveaux libellés ici et incrémenter la version dans `PreferencesService.updateMine`. Pour la recette sur appareil, contrôler successivement un accord à l’inscription, un retrait dans les réglages et une modification sans rapport. Seules les deux premières actions doivent apparaître pour la finalité testée.
