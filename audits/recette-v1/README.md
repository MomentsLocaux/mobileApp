# Moments Locaux • Recette de première publication

**QA-STORE-001 / MVP-P0-012 · 22 décembre 2026 · référence mobile `447bcdd` · environnement unique `moments-locaux-prd`**

**Décision à l’ouverture • NO-GO pour la soumission et la diffusion publique.** La recette manuelle reste à faire. La base sert déjà en production. Une mise à jour des stores distribue le client à davantage de personnes et ne crée aucun environnement séparé.

| Livrable | Usage |
|---|---|
| [Classeur de recette](Recette-V1.xlsx) | Fichier de travail du responsable QA. 121 scénarios, 71 P0 et 50 P1, à exécuter sur chaque OS. Deux feuilles de 121 lignes, bilan, matrice, anomalies, contrôles et registre. |
| [Catalogue CSV](Scenarios.csv) | Import en outil de gestion de tests, UTF-8 et séparateur point-virgule. Créer une exécution par plateforme. |
| [Audit de publication](Audit.md) | Preuves techniques, limites, actions, responsables et conditions de sortie. |
| [Protocole des données](Donnees.md) | Comptes, événements, autorisations, isolation, suppression et contrôle indépendant. |
| [Inventaire npm](Dependances.csv) et [alertes à qualifier](Alertes-npm.csv) | Versions verrouillées, dépendances directes, écarts Expo, gravité et liens vers les avis. Voir aussi les [pods iOS](Pods-iOS.csv). |

## Préparation locale sur simulateur

Le [guide autonome](PROMPT_AGENT_QA.md) inclut une phase 0 pour créer, vérifier et retirer un lot synthétique hors ligne. L’aperçu isolé de l’Agenda est distinct des preuves attendues sur le client connecté.

## Préparer la campagne

1. Le responsable release identifie le candidat exact dans **Matrice**. Relever SHA, profil, empreinte du binaire, numéro, modèle, OS, langue, fuseau, connectivité, mode d’installation, configuration effective et date. Garder les preuves dans l’espace QA restreint. Un build local branché sur la production n’atteste pas le comportement du build signé.
2. Le responsable QA duplique le classeur par candidat. Commencer par un iPhone et un Android réels sur les canaux de distribution internes, puis couvrir le minimum supporté, le dernier OS, un Android à pages de 16 Ko, un petit écran et une mise à jour. Pour chaque famille d’appareils supplémentaire, copier la feuille OS dans un dossier de preuves distinct et reporter le pire résultat au bilan principal. Vérifier tablette si distribuée. Un émulateur complète les essais.
3. Enregistrer les accords et bornes de la [campagne PROD](Donnees.md). Toute étape susceptible d’écrire, de générer un coût ou de toucher un tiers reste **Bloquée** tant que ses conditions manquent. Ne jamais utiliser un compte client. Aucune vraie annonce ne doit être sollicitée en boucle.
4. Le point de départ normal est un particulier connecté, accueil chargé. Prévoir des comptes distincts pour la première utilisation, la reconnexion, les droits et la suppression. Les chemins d’entrée et de sortie sont inclus car ils conditionnent la publication. Le rôle d’administration reste dans la console web.

## Exécuter et rendre compte

- **Filtre express** sur les deux plateformes à chaque nouvelle livraison : V1-01-01/02/04, V1-03-01, V1-04-01/05, V1-05-01/05, V1-06-01, V1-07-02, V1-10-01, V1-12-01 et V1-13-09. Arrêter la passe concernée en cas de crash reproductible, fuite, écriture inattendue ou envoi à un tiers. Protéger les preuves, prévenir immédiatement exploitation et responsable de la protection des données.
- **Passe complète** par domaine, puis reprise après interruption, changement de compte, perte réseau et mise à jour. Prévoir un cycle hebdomadaire réel, le lendemain pour la pépite et l’expiration d’un export. Ne pas avancer l’horloge serveur. Les indicateurs J+30 peuvent être validés sur des données synthétiques hors ligne. Aucune cohorte artificielle en production.
- Chaque ligne porte un identifiant stable, une priorité, un contexte, une tâche et un résultat attendu. Le testeur renseigne **statut, compte rendu factuel, référence de preuve, ticket éventuel, testeur, horodatage et configuration**. Exemple fictif : « I1, 16 h 22, 3/3 retours à la même fiche en un geste, aucune modale résiduelle, vidéo QA-037 ». Pour plusieurs étapes, consigner le résultat de chacune. Une étape requise en échec fait échouer la ligne.
- **OK** exige une observation et une preuve. **Échec** signifie écart constaté. **Bloqué** signifie essai impossible ou interdit. **À faire** signifie non exécuté. **N/A** est réservé à une absence légitime documentée, par exemple un mécanisme propre à un autre OS. Visa QA obligatoire, avec motif et preuve. Une absence de données, un droit non accordé ou une anomalie ne valent pas N/A.
- Ouvrir un ticket par cause avec build, prérequis, étapes minimales, résultat attendu et réel, fréquence, impact, horodatage, appareil et preuve expurgée. **P0** pour sécurité, confidentialité, perte de données, indisponibilité du parcours principal ou refus store probable. **P1** pour fonction essentielle dégradée. **P2** pour défaut mineur sans enjeu de conformité. La priorité de la ligne indique l’ordre de test. Qualifier séparément la gravité du défaut.
- Après correction conserver le constat initial, rejouer sur le nouveau candidat, vérifier les écrans adjacents et les deux OS si le code est commun. Rejouer les P0 et relier les preuves réutilisées à une analyse d’impact signée. Une réserve P2 doit être acceptée par QA et produit avec échéance et propriétaire. La ligne ne peut passer en OK que si son critère est rempli.

## Repères métier pour les oracles

**Notifications** — vérifier la configuration réellement en service à l’ouverture de la passe. Les scripts NV2 prévoient une sélection à 18 h de Paris, hebdomadaire le jeudi, horizon domicile de 24 h ou sept jours. La zone séjour complète le domicile sous conditions de consentement et de confirmation, avec position récente de moins de 24 h et rayon de 15 km. Sélection vide sans notification, événement unique vers sa fiche, plusieurs vers le récap. Comparer les totaux au cliché pris lors de la sélection, distinguer la limite de 20 idées par sélection et les retraits ultérieurs. Vérifier séparément génération, décision de livraison, acceptation fournisseur, reçu, affichage réel, toucher et destination. Observer budget et silence selon les paramètres du compte. Aucun push instantané de création.

**Publicité et mesure** — utiliser les unités de démonstration ou le statut d’appareil de test prouvé avant tout parcours. Distinguer demande, chargement, impression, clic et comptage. Refuser le ciblage ne signifie pas systématiquement absence d’annonce. Vérifier aussi l’absence de requête si le SDK l’interdit.

**Catalogue** — noter la référence, zone, filtre, horodatage et état d’une fiche avant de comparer deux écrans. Ne pas assimiler favori, présence et inscription. Les fonctions hors périmètre restent inaccessibles même via lien direct. En cas de divergence entre spécification et application, documenter l’écart sans réécrire l’attendu pendant la passe.

## Procès-verbal de sortie

Le bilan compare les 242 dossiers et les 14 contrôles. Les cases vides, blocages, échecs, anomalies non closes et purges en attente empêchent la recommandation de signature. Les filtres de feuille ne changent pas le calcul. Les formules assistent la décision. Elles ne vérifient ni l’authenticité des preuves ni les cas oubliés. Contrôler que les registres sont complets, même s’ils sont vides. Si aucune donnée créée, attester ce fait dans le contrôle de purge. Les seuils de performance et de qualité proposés doivent être acceptés avant le premier essai.

| Décision | Minimum exigé |
|---|---|
| GO pour soumission | Zéro P0/P1 ouvert, tous les scénarios applicables conformes avec preuve, exclusions légitimes signées, réserves P2 datées, 14 contrôles acceptés, purge et contre-vérification, validation QA, sécurité, technique et produit. |
| GO pour ouverture | Conditions précédentes toujours vraies, approbation des stores, version et pays contrôlés, support et télémétrie disponibles, vérification des fonctions externes immédiatement avant ouverture, plan de suspension prêt. |
| NO-GO | Toute condition manquante. Inscrire le point bloquant, son propriétaire et la date de réexamen. Une seule plateforme peut être autorisée par décision séparée si son dossier complet et les risques communs sont soldés. |

Archiver le classeur figé, les empreintes des binaires et le dossier de preuves. Compléter le PV dans **Bilan** avec la décision, les réserves, les noms et les dates. Toute modification du binaire, d’un réglage sensible ou du backend après visa impose une revue d’impact. Conserver une libération manuelle de la première version.
