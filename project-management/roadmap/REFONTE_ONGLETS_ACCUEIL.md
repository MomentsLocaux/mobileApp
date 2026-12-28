# Moments Locaux · Mon accueil, mes sorties

NAV-HOME-000 · Proposition produit et technique du 28 décembre 2026 · Base étudiée main f26bff9

## 1. La décision proposée

Conserver cinq onglets. Remplacer Carte au centre par Recherche avec deux vues, Liste et Carte. Transformer l’accueil en tableau de bord personnel, lisible en quelques secondes. Il doit répondre à trois questions. Quoi de neuf depuis ma visite ? Que puis-je faire aujourd’hui ? Qu’ai-je déjà prévu ?

Lancer avec une composition utile sans configuration, dix modules disponibles et un éditeur simple. Les options suivantes dépendent de la qualité des données et de l’usage observé. Les widgets sont internes à l’application. La personnalisation reste une proposition à valider pour la prochaine version dans le cadre du gel Alpha.

| Onglet | Promesse | Interaction principale |
| --- | --- | --- |
| Accueil | Ma journée autour de moi | Comprendre, ouvrir une sélection ou une fiche |
| Propositions | Trouve-moi une idée | Aimer, passer, ouvrir sur un appui fixe |
| Recherche | Je sais ce que je veux | Chercher, filtrer, trier, basculer Liste ou Carte |
| Agenda | Je prépare mes sorties | Retrouver mes dates et mes intérêts |
| Profil | Je gère mon espace | Compte, préférences et autorisations |

## 2. Premier écran et personnalisation

En-tête fixe dans la composition, défilant avec la page. Salutation, commune et rayon, raccourci de recentrage, cloche et bouton Personnaliser. Garder la signature illustrée de Moments Locaux en format court. La météo peut se loger dans cet en-tête. Le choix du territoire règle le contexte personnel. La recherche d’événements, les filtres, le tri et le carnet daté passent dans Recherche.

Composition recommandée pour une visite de retour. Première rangée de deux tuiles Aujourd’hui et Gratuites. Puis Depuis ta visite, Ma prochaine sortie et La pépite du jour. Placer les deux compteurs et au moins une action personnelle avant le premier défilement sur un écran courant. Si une sortie prévue est imminente, indiquer son heure dans sa carte sans bouleverser l’ordre choisi.

À la première visite, remplacer Depuis ta visite par Nouveautés 24 h. Sans agenda, proposer une seule idée près de soi. En invité, préférer les modules publics et une invitation discrète à s’identifier lors d’une action privée. Sans territoire, afficher Choisir un lieu et garder l’agenda utilisable. Ne pas répéter un événement sur deux grandes cartes si une autre idée est disponible.

### Composer mon accueil

- Personnaliser ouvre un brouillon avec aperçu, catalogue par usage, ajout, retrait et réorganisation. Un appui de 400 ms soulève le widget. Un déplacement de plus de 8 points avant ce délai laisse défiler la page. Afficher un repère d’insertion et faire défiler automatiquement près des bords. Au relâchement, réordonner sans ouvrir la fiche. Maintenir les boutons Monter et Descendre pour l’accessibilité. Enregistrer valide, Annuler restaure. Prévoir Rétablir la disposition avec confirmation.
- Deux formats. Mini occupe une demi-ligne, Large toute la largeur. Un mini isolé s’étend sur sa ligne. À grande taille de texte, passer en une colonne. Cible tactile de 44 points au minimum sur iOS et 48 dp sur Android.
- Recommandation initiale de cinq modules, plafond à tester de huit, un exemplaire par module. Un emplacement vide ne laisse pas de trou. Un module masqué faute de données reste dans l’éditeur avec son motif.
- Proposer trois compositions facultatives. Essentiel reprend la disposition par défaut. Spontané privilégie Maintenant, Ce soir, Gratuit, Pépite et Autour de moi. Organisé privilégie Prochaine sortie, Agenda, Week-end, Depuis ma visite et Recherches enregistrées. Les compositions avancées arrivent avec leurs modules.
- Sauvegarde locale par compte et espace invité distinct, versionnée, avec ordre, identifiant et format. Aucun identifiant d’événement, lieu précis ou historique dans cette configuration. Ne jamais copier le profil de l’invité sans son accord. Une mise à jour conserve les choix et présente les nouveautés dans le catalogue.
- Exclure de l’éditeur les éléments de service nécessaires, notamment les accès au compte et le suivi d’une suggestion en attente. Aucun message commercial déguisé en recommandation. Les réglages de l’accueil ne modifient ni les notifications ni les autorisations.

## 3. Catalogue priorisé de 24 widgets

Les chiffres illustrent les libellés, ils ne décrivent pas une offre réelle. A correspond au lancement. B enrichit l’expérience après mesure. C regroupe les expériences qui exigent des données supplémentaires ou une validation produit. Les cinq premières lignes forment la composition par défaut d’un membre de retour.

| Lot | Widget | Format | Exemple affiché | Action et condition |
| --- | --- | --- | --- | --- |
| A | Sorties du jour | Mini | 24 sorties | Liste du jour dans le rayon affiché. Distinguer les sorties terminées. |
| A | Gratuites | Mini | 8 gratuites | Liste du jour avec gratuité confirmée. Un prix inconnu reste inconnu. |
| A | Depuis ta visite | Large | 6 nouvelles sorties | Liste des publications depuis la dernière visite réussie sur ce territoire. Figer la date de référence pendant la session. |
| A | Ma prochaine sortie | Large | Jazz au parc · 19 h 30 | Fiche avec date, lieu, puis itinéraire. Distinguer intérêt et participation. |
| A | La pépite du jour | Large | Une surprise à 4 km | Révéler puis ouvrir la fiche. Une pépite stable par jour selon les règles actuelles, membre connecté. |
| A | Nouveautés 24 h | Mini | 12 publications | Liste par publication récente, même si la sortie a lieu dans un mois. Éviter le doublon avec Depuis ta visite. |
| A | Autour de moi | Large | 3 idées près de Fontoy | Une à trois affiches, distance et heure. Fiche au toucher, recherche sur Voir tout. |
| A | Météo locale | Mini | 17 °C · Éclaircies | Prévision locale horodatée. Masquer si indisponible. Ne pas répéter la météo dans l’en-tête. |
| A | Ça bouge ici | Large | Territoire animé | Réutiliser l’indice et sa légende. Expliquer le calcul au toucher. Aucun score si les données sont insuffisantes. |
| A | Aimé par mes suivis | Large | Deux personnes suivies aiment ce concert | Ouvrir la fiche. Afficher uniquement les signaux autorisés, masquer en l’absence de contenu. |
| B | Maintenant | Mini | En cours à proximité | Liste des événements en cours avec horaires fiables. Écarter les fins inconnues du décompte certain. |
| B | Ce soir | Mini | Dès 17 h | Liste selon le créneau existant. Après la fin de journée, proposer demain explicitement. |
| B | Ce week-end | Large | Samedi et dimanche · 3 idées | Liste du week-end avec les dates visibles. Le dimanche, distinguer la fin du week-end du suivant. |
| B | Mon agenda de la semaine | Large | 3 dates à venir | Agenda sur sept jours, sans double compte des intérêts et participations. |
| B | Dernière chance | Large | Cette expo finit dimanche | Fiche d’une sortie encore visible qui se termine sous 48 h. Exiger une vraie date de fin. |
| B | Mon thème préféré | Large | Concerts près de Fontoy | Recherche sur une catégorie choisie dans l’éditeur, sans modifier les préférences push. |
| B | Ma recherche épinglée | Large | Marchés à Metz · 15 km | Ouvrir une recherche enregistrée, territoire explicitement affiché. Aucun moteur de recherche sur l’accueil. |
| B | Reprendre ma sélection | Mini | 7 cartes restantes | Reprendre la session Propositions ou le récapitulatif de 18 h si disponible. Masquer après la dernière carte. |
| B | Dernières affiches | Large | Les nouvelles affiches | Ouvrir la visionneuse existante. Ne pas confondre glissement et ouverture. |
| B | La vie du coin | Large | Photos des dernières sorties | Ouvrir l’album autorisé. Respecter les options de visibilité et les fonctionnalités activées. |
| C | Une heure devant moi | Mini | Moins de 60 min | Liste avec durée connue et début compatible. Ne promettre aucun temps de trajet. |
| C | Avec les enfants | Large | 3 idées en famille | Recherche par public explicitement renseigné. Vérifier la couverture des données avant exposition. |
| C | Au sec ou au soleil | Large | Pluie ce soir · idées en intérieur | Recherche contextualisée si météo récente et lieu intérieur ou extérieur qualifié. Aucun classement déduit du titre. |
| C | Entre deux rendez-vous | Large | Samedi libre de 14 h à 17 h | Proposer des sorties compatibles avec l’Agenda Moments Locaux, après accord. Aucun accès au calendrier système. |

## 4. Une recherche, deux représentations

Recherche ouvre Liste à la première visite puis le dernier mode utilisé. Barre de texte, Où, Quand, Quoi, Gratuit et filtres avancés. Conserver les recherches récentes et enregistrées ainsi que le calendrier jusqu’à la même date l’année suivante. Tri initial par début, puis distance, popularité, nouveautés et fin prochaine. Regroupement par jour seulement pour le tri chronologique. Les cartes compactes montrent affiche, heure, titre, commune, distance, tarif fiable et cœur.

La bascule Liste / Carte reste visible en haut. Même requête validée, mêmes critères et même référence temporelle. Le tri est une préférence de présentation. Garder le défilement, la sélection et la caméra par recherche. Faire défiler la liste ou déplacer la carte ne change pas les critères. Seul Rechercher dans cette zone adopte le nouveau périmètre, également visible en Liste. Si le nouveau périmètre est rectangulaire, afficher Zone de la carte et proposer de revenir au rayon.

| Départ | Destination | État conservé |
| --- | --- | --- |
| Onglet Recherche ou loupe | Dernière recherche et dernier mode, sinon Liste du jour | Aucune écriture sur le territoire personnel |
| Compteur d’accueil | Liste avec critère et zone du compteur | Ouvrir une sélection temporaire. Retour à ma recherche restaure la recherche antérieure. |
| Voir sur la carte | Même sélection en Carte | Les critères restent identiques pendant la bascule |
| Explorer une date du carnet | Recherche avec lieu et date | Le tableau de bord reste sur la journée courante |
| Fiche, pépite ou prochaine sortie | Fiche de l’événement | Retour à la position exacte de départ |
| Notification de 18 h | Récapitulatif puis Propositions, ou fiche si résultat unique | La session de recherche reste intacte |
| Ancien lien vers /map avec focus | Recherche en Carte, événement ciblé | Un transfert périmé ne masque pas un nouveau lien |

### Exemple de recette de bout en bout

1. Accueil à Fontoy sur 20 km. Dans Recherche, choisir Strasbourg, samedi prochain, concerts gratuits. Noter filtre, tri et première carte visible.
2. Basculer sur Carte, déplacer la caméra sans valider, revenir en Liste. Retrouver le même ordre. Valider ensuite une nouvelle zone et vérifier que les deux vues changent ensemble.
3. Revenir à l’accueil. Vérifier Fontoy, 20 km, aujourd’hui et l’ordre des widgets. Ouvrir Gratuites puis une fiche, revenir et restaurer la recherche précédente.
4. Redémarrer puis changer de compte. Vérifier l’isolation des préférences, l’absence d’ancienne commune et le bon fonctionnement en invité.

## 5. Architecture et qualité des données

- Extraire un état de territoire personnel de useHomeFeed. Ordre de résolution du centre et du libellé selon le choix manuel, le GPS autorisé, la résidence puis Choisir un lieu. Garder Autour de toi pendant la résolution GPS. Le nombre d’événements d’une commune ne détermine jamais le nom affiché.
- Isoler la disposition dans un magasin local dédié. Définir un registre typé avec identifiant, formats, public, conditions, sources, état vide, action et composant. Un widget n’exécute pas sa propre copie d’une requête commune. Ne charger les sources facultatives que si au moins un widget visible les consomme.
- Mutualiser useTerritoryOverview, useTerritoryWeather, useTerritoryGem, useTerritorySignals, useHomeFriends et l’agenda. Charger l’essentiel avant le social. Un refus GPS, une panne météo ou un échec social ne bloque pas la page. Prévoir cache daté, relance locale et mise à jour au changement de jour ou de territoire.
- Réserver discoveryFiltersStore à la recherche. Regrouper les critères validés, le mode et les résultats dans une session de recherche. Utiliser une action typée à sens unique pour les raccourcis d’accueil. Retirer progressivement les restaurations temporaires de place entre onglets une fois la compatibilité des liens démontrée.
- Garder le point d’entrée map pendant la transition pour préserver MapAwareTabBar, les liens profonds et le bouton flottant. Le comportement lié à la carte, notamment son masquage de barre et la position du +, dépendra aussi du mode actif. Ne pas initialiser Mapbox tant que la liste seule est affichée.
- Réemployer SearchBar, SearchCalendar, MapDiscoveryEventCard, les fonctions de filtrage et de tri, le cache et les actions sociales. EventsListScreen utilise encore useFilterStore et une limite de 100. Réutiliser ses composants utiles sans introduire une deuxième source de critères. Propager Gratuit au stockage des critères, au compteur et aux deux vues.
- Le pool accueil est limité à 120 événements, les aperçus de recherche à 300 et les listes d’identifiants du territoire à 80 par compteur. Un total fiable peut dépasser les identifiants disponibles. Transmettre zone de calcul, période, critère et seuil de publication figés. Recharger la suite par une requête équivalente paginée. Si impossible, préciser le caractère partiel et bloquer la promesse de liste exhaustive.
- Comparer les ensembles d’identifiants au même instant, après dédoublonnage et contrôles de visibilité. Une grappe de marqueurs ne vaut pas une sortie. Distinguer le total de la recherche et les résultats visibles dans la fenêtre. Une sortie annulée ou retirée disparaît des deux vues. Vérifier l’écart entre centre GPS et cellule arrondie du calcul territorial.
- Si une évolution serveur est requise, ouvrir un ticket spécifique avec validation humaine avant toute migration. Ne pas réactiver de moteur de découverte, gamification ou interface hors Alpha. Aucune nouvelle notification liée à la personnalisation.

## 6. Feuille de route intégrée

Tickets proposés et estimations en jours de développement mobile pour une personne, après validation du périmètre. Chaque ticket a sa branche et sa revue. Les dépendances serveur, la validation produit et les tests utilisateurs restent à chiffrer séparément.

| Ticket | Livraison | Critère de sortie | Jours |
| --- | --- | --- | --- |
| NAV-01 | Audit des liens, filtres, limites, mesures de référence et test des maquettes | Comprendre Liste / Carte, le rôle de l’accueil et la personnalisation avec des utilisateurs | 1–2 |
| NAV-02 | Séparer territoire, recherche et préférences de présentation | Le test Fontoy / Strasbourg passe dans les deux sens et après redémarrage | 2–3 |
| NAV-03 | Contrat de requête et pagination | Cas 0, 1, 80, 81, 300 et 301, tri global stable, critères appliqués et résultats cohérents | 2–4 |
| NAV-04 | Onglet central, recherche et liste virtualisée | Filtres, tarif, année glissante, regroupement, restauration du défilement, erreurs et invité | 3–4 |
| NAV-05 | Mode Carte, liens et raccourcis | Bascule sans requête identique inutile, zone validée explicitement, retour fiche et liens historiques opérationnels | 2–3 |
| HOME-01 | Tableau de bord par défaut, registre et dix modules A | Les cinq emplacements ont un contenu ou un repli. L’accueil ne contient plus le moteur de recherche. | 3–4 |
| HOME-02 | Catalogue, édition et persistance locale | Ajouter, masquer, réordonner, annuler, restaurer, changer de compte, utiliser le lecteur d’écran | 2–3 |
| HOME-03 | Recette croisée et activation progressive | iOS et Android, cache, mobilité, jour suivant, grands textes, réseau lent, retour arrière validé | 2–3 |

Total indicatif de 17 à 26 jours pour le premier périmètre. NAV-01 précède le reste. Après NAV-02, préparer HOME-01 en parallèle de NAV-03 et NAV-04 si l’équipe le permet. Basculer les raccourcis seulement quand NAV-05 fonctionne. Livrer d’abord la recherche unifiée, puis le tableau de bord, puis son éditeur. Garder un retour indépendant à l’ancienne navigation et à l’ancien accueil pendant la recette.

Après lancement, prioriser B par petits groupes selon les observations. Commencer par Maintenant, Ce soir et Ce week-end si les données temporelles sont fiables. Tester ensuite l’agenda, la reprise des sélections et les raccourcis personnels. Décider séparément de chaque expérimentation C.

## 7. Mesurer l’utilité

Indicateur principal proposé, la part des sessions de découverte avec ajout à l’agenda ou marque d’intérêt sur une sortie. Mesurer séparément les deux actions, dédupliquer par session et comparer aux mêmes jours de semaine avant activation. Vérifier la rétention à sept jours par cohorte. Aucun gain n’est présumé.

- Par widget, mesurer les impressions réellement visibles, ouvertures, actions utiles après ouverture, masquages et échecs. Un widget d’agenda ou de météo peut être utile sans clic. Tester la compréhension en entretien.
- Pour la recherche, suivre le délai avant la première fiche, les recherches sans résultat, les bascules Liste / Carte, le retour arrière et les écarts entre compteurs et résultats.
- Pour la personnalisation, suivre les dispositions enregistrées puis conservées à sept jours. Comparer les cohortes exposées à l’éditeur plutôt que les seuls utilisateurs qui ont choisi de personnaliser.
- Garde-fous sur le temps d’affichage, les requêtes par session, les erreurs, les collisions du + et les régressions Agenda / Propositions. Réutiliser les événements analytiques disponibles, respecter les choix de mesure et exclure coordonnées, adresses, texte recherché et identifiants sociaux.
- Recette technique avec npm run typecheck, npm run lint, npm test et vérifications natives. Vérifier la charte et les surfaces liées avant livraison. Aucune modification du code produit dans ce lot de conception.

## Repères du dépôt

ADR_001_ADMIN_MODERATION_WEB_APP.md et ADR_002_MOBILE_MVP_SCOPE.md · MVP_SCOPE.md · HOME_CONTEXTUAL.md · DISCOVER_MON_TERRITOIRE_LOT0.md · docs/CHARTER_UI_SURFACES.md · docs/MAP_SCREEN_ORCHESTRATION.md · audits/wave-2-reliable-mvp/02_SEARCH_MAP_LOCATION_AUDIT.md · audits/wave-2-reliable-mvp/03_PERFORMANCE_MOBILE_AUDIT.md
