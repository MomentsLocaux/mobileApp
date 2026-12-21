# Moments Locaux · Engagement quotidien

**Backlog Jira proposé · 21 décembre 2026 · ENG-PLAN**
Périmètre du lancement gratuit avec publicités natives. Les identifiants ENG sont locaux. Les tickets ne sont pas créés dans Jira.

## Résultat recherché

Donner une raison de consulter l’app en semaine et de revenir préparer le week-end. La première action utile à favoriser est l’enregistrement d’une sortie. L’objectif à tester est de **2 000 utilisateurs actifs par jour en moyenne sur 30 jours**, soit par exemple 10 000 personnes actives six jours chacune. Aucune hypothèse de retour quotidien individuel.

**Décision de lancement** — Ne pas attendre les fonctions de groupe. Vérifier les parcours existants sur les versions candidates avant d’investir dans de nouvelles fonctions. Les abonnements, partenariats, récompenses, check-ins, concours et publicités supplémentaires restent hors périmètre. Aucun envoi instantané à la création d’un événement.

## Ordre de travail proposé

| Étape | Tickets | Décision attendue |
| --- | --- | --- |
| Préparer la version candidate | ENG-001 à 003, 006 et 010 | Les deux modules fonctionnent, les données sont exploitables et les zones pilotes identifiées. |
| Observer les premières visites | ENG-004, 005 et 007 à 009 | Une personne comprend ce qui a changé et peut enregistrer une sortie. |
| Améliorer le retour | ENG-011 à 018 | Prioriser selon les abandons observés, sans augmenter la pression publicitaire ou les push. |
| Faire le bilan | ENG-022 | Après deux semaines complètes par cohorte, décider du prochain test. Compléter J+30 à maturité. |
| Étudier le collectif | ENG-019 à 021 | Après le MVP, seulement si le partage simple est utilisé. |

P0 couvre les vérifications et mesures prioritaires du pilote. Seuls les défauts bloquants de parcours, de confidentialité ou de fiabilité justifient un arrêt de la diffusion. P1 couvre les améliorations guidées par les observations. P2 reste à arbitrer. Les responsables indiqués sont des métiers proposés, sans affectation nominative.

## Mesures et hypothèses

| Indicateur | Définition | Repère proposé |
| --- | --- | --- |
| Activation | Premières visites mesurables avec au moins un ajout confirmé, divisées par les premières visites mesurables | 30 % |
| Exploration | Premières visites avec au moins trois fiches distinctes, sur les mêmes visites | 50 % |
| Rétention ponctuelle | Membres d’une cohorte d’inscription revenus le jour exact, divisés par les inscrits observables ayant atteint ce jour | J+1 25 %, J+7 15 %, J+30 10 % |
| Retour en deuxième semaine | Au moins un retour entre J+7 et J+13 inclus, parmi les inscrits observables ayant atteint J+13 | 30 % |
| Fréquence | Moyenne des utilisateurs distincts par jour sur 30 jours divisée par les utilisateurs distincts de cette période | 20 % |
| Équilibre publicitaire | Charges mensuelles × 1 000 ÷ (30 × impressions réelles par jour actif × eCPM en euros) | 1 667 actifs/jour avec 75 €, 1,5 impression et 1 € d’eCPM |

Ces repères sont des hypothèses produit, sans valeur de prévision. Utiliser les jours civils de Paris. Afficher les effectifs et la couverture de mesure. Ne pas additionner des invités et des comptes identifiés comme s’il s’agissait de personnes distinctes. Sur les 30 jours précédant le relevé, seules trois personnes identifiées ont des ouvertures mesurées. Aucun taux de fidélisation représentatif ne peut en être déduit.

## Mode d’emploi Jira

Le [CSV associé](./ENGAGEMENT_QUOTIDIEN_JIRA.csv) contient une ligne par ticket. Mapper Summary, Description, Issue Type et Labels. Adapter les types Story et Task au projet. La priorité, le chantier et les dépendances figurent dans Description. Les liens de blocage sont à créer après attribution des clés Jira. Vérifier les doublons avec les travaux existants sur le territoire, ALBUM-001, SCRUM-299 et Notifications V2 avant import.

Pour chaque livraison, joindre les preuves correspondant aux trois critères. Vérifier iOS et Android pour le mobile, les états vides et les refus d’autorisation applicables. Respecter les préférences analytiques. Ne pas transmettre de coordonnées précises, de texte libre ou de données de contacts aux outils de mesure. Conserver les opérations administratives dans la console web.

## Index

| Réf. | Priorité | Chantier | Sujet | État initial |
| --- | --- | --- | --- | --- |
| [ENG-001](#eng-001) | P0 | Lancement | Rendre Mon territoire et Album du moment explicites dans EAS | Configuration réalisée |
| [ENG-002](#eng-002) | P0 | Lancement | Valider les deux modules sur les versions candidates iOS et Android | À tester |
| [ENG-003](#eng-003) | P0 | Mesure | Fiabiliser les mesures de retour et isoler les usages internes | À fiabiliser |
| [ENG-004](#eng-004) | P0 | Mesure | Suivre la rétention hebdomadaire et la première sortie enregistrée | À développer |
| [ENG-005](#eng-005) | P0 | Mesure | Mesurer le revenu des publicités natives et leur effet sur le retour | À mesurer |
| [ENG-006](#eng-006) | P0 | Offre locale | Identifier les territoires où le catalogue suffit pour revenir | À développer |
| [ENG-007](#eng-007) | P0 | Accueil | Montrer ce qui a changé depuis la dernière visite | À fiabiliser |
| [ENG-008](#eng-008) | P0 | Accueil | Faire de la pépite du jour un rendez-vous fiable | À fiabiliser |
| [ENG-009](#eng-009) | P0 | Agenda | Faciliter le premier ajout à l’agenda | À améliorer |
| [ENG-010](#eng-010) | P0 | Accueil | Vérifier que le nouvel accueil reste rapide | À tester |
| [ENG-011](#eng-011) | P1 | Accueil | Réduire les répétitions dans l’accueil et les propositions | À développer |
| [ENG-012](#eng-012) | P1 | Offre locale | Proposer une autre recherche quand les idées manquent | À améliorer |
| [ENG-013](#eng-013) | P1 | Accueil | Adapter les suggestions aux moments creux de la semaine | À expérimenter |
| [ENG-014](#eng-014) | P1 | Agenda | Retrouver sa prochaine sortie et rebondir en cas d’annulation | À améliorer |
| [ENG-015](#eng-015) | P1 | Notifications | Vérifier que les récaps donnent envie de revenir | À tester |
| [ENG-016](#eng-016) | P1 | Albums | Donner une suite à une sortie avec son album | À améliorer |
| [ENG-017](#eng-017) | P1 | Albums | Faire revenir vers une réaction ou un souvenir pertinent | À fiabiliser |
| [ENG-018](#eng-018) | P1 | Partage | Faciliter le partage d’une sortie avec un proche | À fiabiliser |
| [ENG-019](#eng-019) | P2 | Partage | Partager une sélection courte de sorties | Après MVP |
| [ENG-020](#eng-020) | P2 | Partage | Choisir une sortie ensemble par vote | Après MVP |
| [ENG-021](#eng-021) | P2 | Partage | Conserver une liste de sorties commune | Après MVP |
| [ENG-022](#eng-022) | P1 | Mesure | Évaluer le pilote et décider des priorités suivantes | À planifier |

## Fiches prêtes à reprendre

<a id="eng-001"></a>

### ENG-001 · Rendre Mon territoire et Album du moment explicites dans EAS

**Lancement · P0 · Task · Release · Configuration réalisée**

Dépendances — Aucune

Les deux options sont actives dans le .env local ignoré. Le code et les fonctions serveur existent.

Fiabiliser la configuration des prochains builds.

**Critères d’acceptation**

1. Contrôler les deux options à true sur les cinq profils EAS.
2. Vérifier que les autres options et les identifiants publicitaires sont inchangés.
3. Joindre le résultat de la validation de configuration. La vérification sur appareil relève de ENG-002.

Indicateur — 5 profils conformes sur 5.

<a id="eng-002"></a>

### ENG-002 · Valider les deux modules sur les versions candidates iOS et Android

**Lancement · P0 · Task · QA mobile · À tester**

Dépendances — ENG-001

Les options du dépôt ne prouvent pas le contenu du binaire installé.

Tester une installation neuve et une mise à jour avec un invité et un compte connecté.

**Critères d’acceptation**

1. Vérifier l’accueil territorial, le radar et le retour depuis la carte dans une zone dense puis peu fournie.
2. Depuis une fiche, ouvrir l’album, revenir par Info et fermer par glissement vers le bas sans empiler les écrans. Tester aussi un lien direct à froid.
3. Vérifier les états hors connexion, sans localisation et sans contribution. Documenter version, preuves et anomalies bloquantes.

Indicateur — Aucune régression bloquante sur les deux plateformes.

<a id="eng-003"></a>

### ENG-003 · Fiabiliser les mesures de retour et isoler les usages internes

**Mesure · P0 · Task · Data et mobile · À fiabiliser**

Dépendances — Aucune

Les événements app_opened et session_end et les vues de rétention existent. Les ouvertures historiques concernent trop peu de comptes pour conclure.

Valider la remontée des événements avant de fixer une référence.

**Critères d’acceptation**

1. Sur un compte de recette, vérifier une ouverture par retour au premier plan et aucune duplication après reprise hors connexion.
2. Distinguer comptes internes, invités mesurables et inscrits. Tester le refus de mesure et le changement de compte, sans position précise ni texte libre.
3. Comparer les résultats avec les journaux de test pour deux jours distincts et documenter les événements perdus ou non attribués.

Indicateur — Écart entre scénario de recette et événements collectés.

<a id="eng-004"></a>

### ENG-004 · Suivre la rétention hebdomadaire et la première sortie enregistrée

**Mesure · P0 · Story · Data et console web · À développer**

Dépendances — ENG-003

Les vues J+1, J+7 et J+30 mesurent des jours précis. La vue stickiness_weekly mesure WAU/MAU.

Ajouter au tableau web une lecture adaptée à une app de sorties.

**Critères d’acceptation**

1. Présenter DAU moyen, MAU, DAU/MAU, J+1, J+7, J+30 et retour entre J+7 et J+13. Exclure les cohortes incomplètes de chaque mesure.
2. Afficher les volumes et séparer semaine et week-end. Comparer les personnes ayant enregistré une sortie lors de la première visite aux autres.
3. Permettre une lecture par version et zone agrégée, masquer les petits groupes et tester les calculs avec un jeu de données connu.

Indicateur — Retour en deuxième semaine et DAU moyen sur 30 jours.

<a id="eng-005"></a>

### ENG-005 · Mesurer le revenu des publicités natives et leur effet sur le retour

**Mesure · P0 · Task · Mobile et data · À mesurer**

Dépendances — ENG-003

AdMob est prévu sur l’accueil, les résultats et les fiches. Le code limite les emplacements et écoute les impressions confirmées.

Établir le revenu réel par jour actif et comparer les parcours avec et sans exposition.

**Critères d’acceptation**

1. Vérifier les blocs réels dans la version de production et utiliser uniquement les blocs de test en recette. Tester le refus de consentement.
2. Rapprocher impressions et recettes AdMob des jours actifs sur la même période et la même plateforme. Distinguer chargement et impression effective.
3. Suivre aussi le premier enregistrement, les abandons et le retour en deuxième semaine. Ne pas ajouter de publicité ni relever le plafond pendant la mesure.

Indicateur — Revenu mensuel réel rapporté aux dépenses techniques réelles.

<a id="eng-006"></a>

### ENG-006 · Identifier les territoires où le catalogue suffit pour revenir

**Offre locale · P0 · Task · Data et ingestion · À développer**

Dépendances — Aucune

Le nombre d’événements national ne décrit pas l’offre accessible autour d’une personne.

Créer un suivi quotidien de la couverture pour les territoires pilotes.

**Critères d’acceptation**

1. Par cellule et rayon, compter les sorties distinctes encore accessibles aujourd’hui, ce soir, demain et ce week-end, puis les nouvelles publications sur 24 h.
2. Écarter annulations et doublons d’import. Comparer les résultats à la liste mobile pour des zones dense, rurale et vide.
3. Distinguer un incident d’import d’une vraie absence d’offre et lister les territoires où enrichir les sources en priorité.

Indicateur — Part des zones sans nouveauté et volume médian de sorties accessibles.

<a id="eng-007"></a>

### ENG-007 · Montrer ce qui a changé depuis la dernière visite

**Accueil · P0 · Story · Mobile et données · À fiabiliser**

Dépendances — ENG-002, ENG-003

Mon territoire prévoit déjà un bandeau de nouveautés et un compteur sur 24 h.

Rendre le bénéfice du retour évident dès l’ouverture.

**Critères d’acceptation**

1. Conserver le point de comparaison par compte et territoire pendant la visite. La première visite ne doit pas annoncer de fausses nouveautés.
2. Afficher les nouvelles publications pertinentes depuis la visite précédente. Conserver un libellé distinct pour les dernières 24 h.
3. Ouvrir la liste correspondant au nombre annoncé. Vérifier changement de zone, aucun résultat, publication retirée et retour depuis une fiche.

Indicateur — Ouvertures des nouveautés par affichage et enregistrements issus de la liste.

<a id="eng-008"></a>

### ENG-008 · Faire de la pépite du jour un rendez-vous fiable

**Accueil · P0 · Story · Mobile et données · À fiabiliser**

Dépendances — ENG-002, ENG-003

La carte DailyGemCard et la sélection serveur existent pour les comptes connectés.

Garantir une suggestion utile, stable et renouvelée.

**Critères d’acceptation**

1. Un compte retrouve la même pépite sur deux appareils pour le même jour et territoire. Vérifier le changement de jour local.
2. Éviter une répétition récente si une autre sortie pertinente existe. Remplacer ou masquer une sortie annulée ou inaccessible.
3. Conserver l’accès à la fiche et à l’agenda. Masquer le module pour un invité ou sans candidat, sans promesse de contenu inexistant.

Indicateur — Révélations, ouvertures et retours le lendemain parmi les comptes éligibles.

<a id="eng-009"></a>

### ENG-009 · Faciliter le premier ajout à l’agenda

**Agenda · P0 · Story · Mobile et produit · À améliorer**

Dépendances — ENG-003

Les favoris, les propositions, les fiches et l’agenda existent déjà.

Rendre immédiatement perceptible l’intérêt de conserver une sortie.

**Critères d’acceptation**

1. Vérifier l’action depuis la fiche et le swipe, puis proposer un accès direct à l’agenda après succès sans écran obligatoire supplémentaire.
2. Après ajout, retrouver exactement une entrée au bon jour au redémarrage. Vérifier retrait, double appui et échec réseau.
3. Mesurer le premier ajout confirmé et la consultation ultérieure de l’agenda. Si une connexion est nécessaire, préserver l’intention après connexion.

Indicateur — Part des premières visites avec une sortie enregistrée.

<a id="eng-010"></a>

### ENG-010 · Vérifier que le nouvel accueil reste rapide

**Accueil · P0 · Task · QA et mobile · À tester**

Dépendances — ENG-002

L’audit de performance signale des mesures sur appareil encore manquantes.

Mesurer l’expérience de retour avec radar, pépite, souvenirs et publicité.

**Critères d’acceptation**

1. Mesurer ouverture à froid, reprise et actualisation sur un Android intermédiaire et un iPhone. Comparer cache vide et cache chaud.
2. Relever le délai du premier contenu utile, le poids des images et les saccades. Simuler une erreur météo et un chargement publicitaire lent.
3. Les modules secondaires ne doivent jamais bloquer la liste principale. Documenter les écarts et ouvrir une anomalie pour chaque blocage.

Indicateur — Délai médian et 95e percentile du premier contenu utile.

<a id="eng-011"></a>

### ENG-011 · Réduire les répétitions dans l’accueil et les propositions

**Accueil · P1 · Story · Mobile et données · À développer**

Dépendances — ENG-006, ENG-007, ENG-009

Le classement actuel tient compte de l’horaire, du lieu et des thèmes.

Favoriser les découvertes sans rendre une sortie introuvable.

**Critères d’acceptation**

1. Distinguer une carte réellement vue, une fiche ouverte, un refus explicite et un favori. Ne pas traiter une carte préchargée comme un refus.
2. Sur un catalogue fourni, réduire la priorité des répétitions et laisser remonter une sortie imminente ou modifiée. Conserver les événements dans la recherche et l’agenda.
3. Sur un petit catalogue, éviter une liste vide artificielle. Vérifier la séparation des comptes et le respect du refus de mesure.

Indicateur — Part de cartes répétées entre deux visites et taux d’ajout.

<a id="eng-012"></a>

### ENG-012 · Proposer une autre recherche quand les idées manquent

**Offre locale · P1 · Story · Mobile · À améliorer**

Dépendances — ENG-006, ENG-011

L’accueil propose déjà plusieurs créneaux et un élargissement de rayon.

Donner un choix clair entre un autre moment et un territoire plus large.

**Critères d’acceptation**

1. Si l’offre est mince, afficher la prochaine période utile ou le rayon disponible avec son nombre de résultats.
2. Exiger un choix explicite avant élargissement. Conserver le domicile, les réglages de notification et le territoire précédent au retour.
3. Masquer les alternatives sans résultat. Distinguer une panne d’un catalogue vide.

Indicateur — Part des visites sans offre qui aboutissent à une fiche.

<a id="eng-013"></a>

### ENG-013 · Adapter les suggestions aux moments creux de la semaine

**Accueil · P1 · Story · Produit et mobile · À expérimenter**

Dépendances — ENG-004, ENG-006

L’accueil contextuel, les créneaux, la météo et Lumia existent.

Tester une proposition utile le matin, après le travail et les jours de faible activité.

**Critères d’acceptation**

1. Réutiliser les créneaux existants et les disponibilités réelles, avec une sélection du soir, de demain ou du week-end.
2. Proposer une question rapide à Lumia si le module est actif. Prévoir une recherche classique quand la météo ou Lumia est indisponible.
3. Comparer les enregistrements et retours du lundi au mercredi avec la période de référence. Garder les filtres choisis par la personne.

Indicateur — Jours actifs en semaine par utilisateur mensuel.

<a id="eng-014"></a>

### ENG-014 · Retrouver sa prochaine sortie et rebondir en cas d’annulation

**Agenda · P1 · Story · Mobile · À améliorer**

Dépendances — ENG-009

NextMomentCard, l’agenda, les rappels et le routage des annulations sont en place.

Faciliter le retour à l’information pratique et la recherche d’un autre plan.

**Critères d’acceptation**

1. Afficher le prochain événement pertinent avec date, lieu, fiche et itinéraire lorsque disponibles.
2. Un changement doit apparaître après actualisation. Une annulation ne doit plus proposer un départ vers la sortie.
3. Depuis l’agenda, proposer des alternatives proches sur le créneau concerné et conserver les autres favoris.

Indicateur — Retours dans l’agenda et alternatives enregistrées.

<a id="eng-015"></a>

### ENG-015 · Vérifier que les récaps donnent envie de revenir

**Notifications · P1 · Task · QA, mobile et data · À tester**

Dépendances — ENG-003, ENG-004

Notifications V2 est activé côté serveur. Les notifications immédiates à la publication restent coupées.

Tester le parcours complet avec des volontaires et évaluer sa valeur.

**Critères d’acceptation**

1. Vérifier 0, 1, 20 et 54 résultats. Tester la fiche unique, la sélection limitée, la liste complète et la carte à froid et à chaud.
2. Contrôler le jeudi et le quotidien à 18 h de Paris, les refus, les horaires silencieux, les doublons et les déplacements. Aucune campagne réelle de test à tous les comptes.
3. Mesurer les ouvertures puis les ajouts attribuables à la session. Comparer les retours avec et sans ouverture de push et surveiller les désactivations.

Indicateur — Ajouts après récap, retours spontanés et désactivations.

<a id="eng-016"></a>

### ENG-016 · Donner une suite à une sortie avec son album

**Albums · P1 · Story · Mobile et produit · À améliorer**

Dépendances — ENG-002, ENG-009

L’album, les contributions et les réactions sont disponibles dans le code.

Proposer un retour utile après une sortie enregistrée sans supposer la présence.

**Critères d’acceptation**

1. Depuis une sortie passée de l’agenda, ouvrir son album si le cycle de vie l’autorise. Ne jamais affirmer que la personne y était.
2. Sans photo, proposer une première contribution si elle est permise, sinon masquer l’invitation. Ne pas montrer de rangée vide.
3. Tester une contribution, sa visibilité après validation et le signalement. Aucune commande de modération dans le mobile.

Indicateur — Ouvertures après la sortie et premières contributions.

<a id="eng-017"></a>

### ENG-017 · Faire revenir vers une réaction ou un souvenir pertinent

**Albums · P1 · Story · Mobile et données · À fiabiliser**

Dépendances — ENG-016

Les souvenirs du territoire et des liens vers les commentaires existent.

Relier les interactions aux souvenirs visibles sans multiplier les alertes.

**Critères d’acceptation**

1. Ouvrir la bonne contribution depuis une interaction prise en charge. Si elle est retirée, proposer un retour sûr vers l’album ou la boîte de réception.
2. Exclure les contenus privés, bloqués ou indisponibles des aperçus. Éviter la répétition du même souvenir à chaque retour.
3. Vérifier l’entrée depuis l’accueil, le retour arrière et les préférences sociales. Aucun nouveau push automatique dans ce lot.

Indicateur — Visites d’albums depuis un souvenir ou une interaction.

<a id="eng-018"></a>

### ENG-018 · Faciliter le partage d’une sortie avec un proche

**Partage · P1 · Story · Mobile et web public · À fiabiliser**

Dépendances — ENG-002, ENG-009

Le MVP autorise le partage natif et les liens vers l’application.

Transformer une découverte en projet de sortie à plusieurs.

**Critères d’acceptation**

1. Partager le lien canonique d’une fiche publique via la feuille système, sans accès au carnet d’adresses.
2. Tester iOS et Android avec et sans application installée. Sans app, afficher au minimum titre, date et ville sur une page publique accessible.
3. Exclure les données personnelles du lien. Gérer les fiches retirées et distinguer l’ouverture du menu de partage d’une invitation reçue.

Indicateur — Ouvertures de liens partagés et ajouts consécutifs lorsque mesurables.

<a id="eng-019"></a>

### ENG-019 · Partager une sélection courte de sorties

**Partage · P2 · Story · Produit, mobile et web · Après MVP**

Dépendances — ENG-018

Extension à étudier après le lancement.

Permettre à un groupe de comparer jusqu’à trois sorties.

**Critères d’acceptation**

1. Choisir une à trois fiches publiques et partager un lien de consultation révocable à durée limitée.
2. Rendre les dates, lieux et liens lisibles sans installation. Réévaluer la disponibilité à chaque ouverture.
3. Ne jamais exposer le reste de l’agenda, le domicile ou les autres favoris. Tester expiration et retrait.

Indicateur — Sélections ouvertes par au moins un destinataire.

<a id="eng-020"></a>

### ENG-020 · Choisir une sortie ensemble par vote

**Partage · P2 · Story · Produit et données · Après MVP**

Dépendances — ENG-019

Hypothèse à confirmer auprès des utilisateurs du partage.

Permettre aux personnes invitées de choisir une option et de l’enregistrer.

**Critères d’acceptation**

1. Définir les droits des participants et la durée du vote avant réalisation. Une personne peut modifier son choix sans multiplier les voix.
2. Ne pas rendre les votes individuels publics. Un lien expiré ou révoqué ne permet plus de voter.
3. Après décision, proposer l’ajout individuel à l’agenda. Aucun ajout imposé ni import de contacts.

Indicateur — Votes aboutissant à un événement enregistré.

<a id="eng-021"></a>

### ENG-021 · Conserver une liste de sorties commune

**Partage · P2 · Story · Produit, mobile et données · Après MVP**

Dépendances — ENG-019

Extension distincte du vote, à examiner après validation de la demande.

Retrouver des idées à plusieurs sans exposer l’agenda personnel.

**Critères d’acceptation**

1. Tester création, invitation, acceptation et départ volontaire. Définir qui peut ajouter et retirer une sortie.
2. Vérifier les droits côté serveur et la perte d’accès après révocation. Aucun partage automatique des favoris privés.
3. Afficher les annulations et permettre un ajout personnel explicite. Prévoir signalement et blocage.

Indicateur — Listes réutilisées sur deux semaines distinctes.

<a id="eng-022"></a>

### ENG-022 · Évaluer le pilote et décider des priorités suivantes

**Mesure · P1 · Task · Produit et data · À planifier**

Dépendances — ENG-004, ENG-005, ENG-006, ENG-007, ENG-008, ENG-009, ENG-010, ENG-015

Le seuil de 2 000 utilisateurs quotidiens reste une hypothèse économique.

Comparer les territoires pilotes et isoler ce qui ramène les personnes.

**Critères d’acceptation**

1. Comparer des cohortes de même maturité selon densité, version et jour d’arrivée. Documenter les tailles et les biais liés aux testeurs et aux refus de mesure.
2. Tester une modification à la fois avec un indicateur principal défini avant le test. Expliquer les limites si les effectifs sont insuffisants.
3. Présenter la décision de conserver, modifier ou retirer chaque expérience et recalculer le seuil publicitaire à partir des chiffres observés.

Indicateur — Jours actifs par mois, retour en deuxième semaine et couverture des coûts.

## Références du dépôt

- [Mon territoire et décisions G1 à G9](./DISCOVER_MON_TERRITOIRE_LOT0.md)
- [Risques de performance](../../audits/home-territory-performance/REMAINING_RISKS.md)
- [Album du moment](../../docs/ALBUM_DU_MOMENT.md)
- [Notifications V2](./NOTIFICATIONS_V2.md)
- [Périmètre MVP](../decisions/ADR_002_MOBILE_MVP_SCOPE.md)
- [Événements de mesure](../../src/utils/analytics-events.ts) et [politique publicitaire](../../src/utils/ads-policy.ts)
