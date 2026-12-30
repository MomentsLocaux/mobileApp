# Les défis de Lumia

Proposition UX · [Maquette interactive](defis-lumia.html) · Données simulées

## Le principe

Chaque lundi, Lumia propose trois idées pour mieux utiliser Moments Locaux. Deux défis au choix révèlent une illustration du territoire dans un carnet privé. Le troisième reste facultatif. Pas de classement, de série perdue ni de récompense monétaire. Une pause ne fait perdre aucune illustration.

**Entrées proposées** — Un widget facultatif « Mes défis » dans la personnalisation de l’accueil et un accès permanent dans Profil. Le widget tient sur une ligne, présente le prochain objectif et indique le nombre de défis terminés. Le retrait du widget conserve la progression.

**Parcours** — Une carte ouvre une explication et un bouton vers la fonction concernée. L’utilisateur revient à ses défis par la navigation habituelle. La progression se met à jour dès que l’action réussit. À la deuxième réussite, Lumia dévoile l’illustration et propose « Voir mon carnet ». Respecter la réduction des animations et annoncer le résultat au lecteur d’écran.

## Sélection et preuves

Choisir trois objectifs réalisables au début de la semaine selon le catalogue accessible, en excluant les moments masqués, annulés ou terminés. Proposer au maximum un objectif de chaque famille. Garder la sélection même si l’utilisateur change de commune. Si une condition devient impossible, proposer gratuitement un remplacement sans toucher aux défis terminés.

| Défi | Condition de disponibilité | Action validée dans l’app |
|---|---|---|
| Premier regard | Au moins trois publications accessibles | Lire trois annonces distinctes pendant deux secondes au premier plan ou ouvrir les trois fiches. Compter une seule fois chaque identifiant. |
| Change de registre | Au moins deux catégories distinctes | Ouvrir deux fiches de catégories différentes. Utiliser la catégorie principale, ignorer les catégories inconnues. |
| Mon week-end | Une sortie ce week-end | Appliquer le filtre « Ce week-end » et ouvrir une fiche issue de cette recherche. |
| Curiosité locale | Carte disponible | Passer de Liste à Carte puis choisir manuellement une autre zone. Aucun déplacement physique requis. |
| À ton image | Personnalisation disponible | Déplacer ou ajouter un widget. Attendre la sauvegarde effective d’un ordre différent. |
| Un temps pour toi | Calendrier disponible | Valider une recherche à une date future. Un résultat vide est accepté. |
| Au fil des jours | Agenda disponible | Ouvrir le calendrier de l’agenda et explorer deux mois différents. |

**En zone peu active**, choisir Curiosité locale, À ton image et Un temps pour toi. Aucune action ne requiert un achat, un partage, un commentaire, une invitation, un organisateur, une présence sur place ou un accès au GPS. La progression ne récompense pas la multiplication des favoris.

## Fonctionnement proposé

- Semaine du lundi à 0 h au lundi suivant dans le fuseau du profil, fixé au démarrage de la semaine. Ne jamais valider rétroactivement des consultations antérieures à l’activation.
- Première version locale, facultative, sans dépendance au suivi analytique. Isoler les données par compte et séparer le mode invité. Conserver les preuves minimales de la semaine, puis uniquement l’identifiant des illustrations débloquées et leur semaine. Ne conserver ni coordonnées, ni texte de recherche.
- Déclencher la progression depuis les actions réussies. Réutiliser le délai de lecture de `PublicationViewer`, les ouvertures de `EventDetailScreen`, les validations de `discoveryFiltersStore` et la sauvegarde de `homeLayoutStore`. Ne pas déduire une visite réelle d’une consultation de fiche.
- Une même action peut avancer deux objectifs différents. Les doublons, les gestes annulés et les simples rendus d’écran ne progressent pas. Une récompense par semaine, même après redémarrage.
- La maquette expose des boutons de simulation uniquement pour la revue. Dans l’application, seule l’action correspondante valide un défi. Aucun serveur ni schéma de défis n’a été ajouté.

## Recette avant intégration

Vérifier une commune sans offre, une date sans résultat, un refus de géolocalisation, deux consultations de la même fiche, un changement de compte, la fermeture puis réouverture, le passage au lundi, la suppression d’une sortie en cours de semaine et la désactivation du widget.
