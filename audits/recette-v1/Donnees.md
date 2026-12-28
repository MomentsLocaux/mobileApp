# Données de recette • contrat de création et de retrait

**Environnement unique • aucune création ni suppression exécutée pendant l’audit.** Les besoins ci-dessous constituent une spécification. Le catalogue réel suffit aux consultations ordinaires. Commencer par le lire et inventorier les manques. Ne jamais inventer une sortie publique pour les combler.

## Lot local du simulateur

Suivre la [phase 0 du guide](PROMPT_AGENT_QA.md). Le lot local QA-V1-AAAAMMJJ-HHMMSS est indépendant de tout lot de production. Les profils et activités sont synthétiques. Le nettoyage local ne porte que sur les quatre fichiers contrôlés du sous-dossier fixtures après accord explicite. Le protocole ci-dessous reste applicable à toute donnée distante.

## Conditions préalables

| Niveau | Autorisé | Conditions |
|---|---|---|
| Lecture | Consultation de sorties déjà publiques, repérage de zones | Aucune action sur le contenu d’un membre. Même une lecture peut générer des mesures et des impressions. Utiliser uniquement des appareils QA et des comptes identifiés. |
| Privé | Préférences et actions réversibles sur ressources QA | Autorisation nominative du responsable, visibilité limitée vérifiée par un témoin, exclusion des communications réelles et mesure de référence. |
| Isolé | Interactions, statut d’événement, push, IA, upload, tests de compte | Validation explicite par opération et preuve technique d’isolation sur tous les canaux. Visa de suppression distinct avant tout effacement. |
| Interdit | Réécriture du catalogue réel, envoi général, faux avis publics, campagnes, changement de paramètres globaux, test de charge en ligne | Utiliser une fixture locale hors réseau pour les cas impossibles. Un essai local ne valide pas à lui seul un parcours exigeant une preuve sur appareil réel. |

**Règle d’arrêt** — l’inscription dans `nv2.testers` ne constitue pas un cloisonnement du catalogue, des messages, du stockage ou de la publicité. Un titre préfixé QA et une URL difficile à deviner ne suffisent pas. Aucun système d’isolation général n’a été démontré. Si la liste blanche n’existe pas, bloquer les scénarios concernés. Le mode privé peut également exclure la sortie de la découverte et donc invalider le test.

## Jeu minimal à réserver

Identifiant de lot proposé `QA-V1-AAAAMMJJ-NN`. Durée proposée de dix jours pour couvrir le prochain jeudi, le changement de jour et une reprise. Prolongation signée si nécessaire. Registre sécurisé distinct de Git avec identifiants réels, propriétaire, date, fuseau, échéance, référents QA et exploitation. Le classeur contient seulement des alias et des références au coffre.

| Alias | Besoin et volume maximum initial | Retrait prévu |
|---|---|---|
| A | Un particulier de retour, domicile Z, quotidien, deux appareils, mesures désactivables. Identité technique détenue par l’équipe. | Désabonnement, révocation des sessions et purge du compte de recette. |
| B | Un pair volontaire, fréquence hebdomadaire, autre OS. | Retirer relations et conversations puis compte. |
| C | Un témoin distinct non autorisé aux ressources privées, sans push. | Vérifier les absences d’exposition puis fermer le compte. |
| D | Un compte jetable par essai destructif, au maximum un actif à la fois. Prévoir séparément e-mail, Google et Apple avec adresses QA, sans lier d’identité personnelle. | Suppression consentie via le parcours de l’app. Contrôle du compte et du fournisseur. |
| R | Compte de revue store distinct, durable pendant la revue, accès minimal. | Hors du lot éphémère. Date d’expiration propre, rotation après chaque revue puis purge après clôture, y compris si rejet. |
| Z et Z0 | Zone dense avec au moins 25 événements pertinents si disponible, et recherche sans résultat documentée. | Retirer seulement les préférences et historiques QA. |
| E1 à E4 | Référencer une sortie future, une multi-jours, une passée avec album, une annulée ou retirée. Réserver les mutations à des objets QA cloisonnés. | Aucun objet réel modifié ni supprimé. Quatre événements synthétiques maximum uniquement si isolation prouvée. |
| M | Deux photos et une affiche synthétiques de l’équipe, sans visage, adresse privée, coordonnées EXIF ni lien tiers. Prévoir JPEG et HEIC. | Inventaire avant dépôt, purge y compris brouillons, originaux, dérivés et cache. |
| Activité | Deux liens sociaux, deux favoris, un fil privé, deux commentaires, un signalement par type, une suggestion, une correction, un export. Long fil de 81 entrées sur fixture locale de préférence. | Réconcilier chaque identifiant y compris file web et historique. Aucun texte envoyé à un vrai membre. |

Un rôle d’opérateur web existant et habilité contrôle les statuts. Ne pas élever les droits d’un compte mobile. Définir les plafonds de requêtes IA et les coûts avec l’exploitant. Les identifiants de boîte mail, de session, les codes, jetons et URLs signées restent hors des preuves.

## Spécification d’isolement si un jeu synthétique devient indispensable

1. **Avant création** — établir une liste explicite de comptes, appareils, boîtes et objets autorisés, associée au lot, à une échéance et à un responsable. Prendre un état initial agrégé et une référence témoin. Une ressource préexistante reste en lecture seule. Définir qui peut arrêter la campagne.
2. **Contrat backend à faire valider séparément** — rattachement serveur des ressources au lot dès leur création, propagé aux dépendances. Filtre serveur sur accès directs, recherche, carte, agrégats, recommandations, compteurs, classements, liens publics, exports, flux social, caches et index. Objets privés par défaut. Interdiction de générer un lien public avant approbation. Vérifier l’absence de visibilité depuis C et depuis une visite sans session. Ne pas publier les fixtures pour contourner un filtre.
3. **Sorties externes** — vérifier les destinataires autorisés avant mise en file et à l’envoi, y compris relances différées. Refuser toute destination non explicitement autorisée. Interdire les campagnes marketing, les envois à des tokens tiers et tout clic sur une vraie annonce. Bloquer les communications à l’expiration. Aucun changement de mode global NV2. Aucun test de charge sur la base de production.
4. **Registre** — enregistrer chaque tentative avant exécution puis compléter avec résultat, référence réelle dans le coffre, parent, système, responsable et date d’expiration. Inclure les échecs et les fichiers envoyés sans ligne métier. Si un élément devient visible à un tiers, arrêter, sécuriser et traiter comme incident.
5. **Acceptation** — une simulation sans écriture liste le périmètre et les dépendances. Aucun élément non marqué, orphelin inconnu ou partagé avec un membre réel n’est supprimable. La demande de changement backend et toute migration éventuelle passent en revue dédiée avec validation humaine. Aucun script de purge automatique n’est livré ici.

## Procédure de fin de campagne

| Quand | Action du responsable | Preuve du contre-vérificateur |
|---|---|---|
| Fin de test ou incident | Geler les créations et relances du lot, désactiver les préférences de test, empêcher la reprise des envois, préserver les preuves expurgées. | Aucun nouvel événement de sortie en attente pour la cohorte. |
| Avant tout effacement | Construire un aperçu en lecture seule par identifiant et système. Comparer au registre. Séparer témoins, comptes de revue, objets partagés et rétentions imposées. Obtenir l’autorisation humaine datée sur la liste exacte. | Double contrôle du périmètre. En cas d’écart, bloquer et investiguer. |
| Après visa | Retirer par les fonctions prises en charge les données créées, en commençant par annulations et relations, réactions, messages, commentaires, signalements et suggestions. Préserver les références de stockage nécessaires avant suppression des parents. | Décompte des résultats et liste des échecs. Ne pas supprimer une conversation ou une fiche d’un tiers. |
| Même opération | Réconcilier objets de stockage, miniatures, affiches, avatars, exports, pièces jointes, objets orphelins et calendriers dédiés. Traiter sélections, alertes, files de reprises et caches QA. Utiliser les interfaces officielles. | Vérifier disparition ou refus des accès précédents avec les seules ressources du lot. Vérifier qu’un témoin préexistant est intact. |
| Comptes en dernier | Déclencher le parcours normal de suppression pour chaque compte autorisé, révoquer sessions et connexions fournisseurs, contrôler les données locales et les appareils. | Vérifier Auth, profil, préférences, consentements, liens sociaux, données de position, fichiers, métriques et statut des demandes. Le marquage Auth seul ne clôture pas la purge. |
| J+1 puis échéance de conservation | Répéter le contrôle après traitements différés et expiration des caches. Examiner fournisseurs IA, messagerie, diagnostics, sauvegardes et mesures. | Zéro résidu actif inexpliqué. Pour les données conservées obligatoirement, documenter fondement, protection, propriétaire, échéance et preuve finale. Empêcher la réintroduction après restauration. |

**PV de purge** — une ligne par objet ou groupe homogène identifié. Conserver stock initial, créations, effacements, anonymisations, rétentions justifiées, solde, anomalie, signature du réalisateur et signature indépendante. L’égalité attendue pour les objets QA est créations = suppressions + anonymisations contrôlées + rétentions justifiées + résidus ouverts. Une deuxième simulation doit renvoyer zéro candidat actif restant. Tout résidu imprévu maintient le contrôle de clôture ouvert. Les preuves techniques expurgées suivent un délai de conservation approuvé par le responsable des données.
