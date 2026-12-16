# Synthèse

## Réponses

1. **10 000 actifs par jour.** Raisonnable pour le catalogue actuel si l’accueil ne relance pas le pouls et la jauge à chaque focus. Ce n’est pas certifié : la fonction complète n’a pas été rejouée, et aucun pic simultané n’a été mesuré.
2. **Utilisateurs simultanés.** Non mesuré. Le fragment d’intérêt à Bordeaux 80 km prend 33 ms seul, sans concurrence. On ne déduit pas un plafond de sessions à partir de ce chiffre.
3. **Premier goulot.** Le parcours des événements du rayon dans le pouls, pas le volume d’intérêts actuel. Ensuite, la répétition de ces lectures à chaque retour sur l’accueil. Cette répétition est celle qui a été coupée.
4. **Implémenté.** Caches de la jauge (5 min), du radar (2 min), des souvenirs (5 min), du pouls (3 min), de la pépite (10 min) et des lectures privées (45 s). Déduplication des requêtes de signaux déjà en vol. Chargement des souvenirs et du pouls après le premier travail d’interaction. Actualisation manuelle conservée.
5. **Gains mesurés.** Le fragment SQL n’a pas été accéléré. Les variantes testées font 56,0 ms et 0,25 ms contre 33,2 ms, et la plus rapide ne vaut que pour 27 intérêts. Le gain applicatif est un nombre d’appels : jusqu’à 2 RPC de signaux en moins à chaque retour sur l’accueil pendant la fenêtre de cache. La latence ressentie sur téléphone est non mesurée.
6. **Règles métier.** Conservées. Seuil 10, déduplication, rayon, visibilité, pépite par jour, invités sans pépite, blocage des souvenirs inchangé. Les longues périodes « en cours » aussi.
7. **Maintenabilité.** Les durées vivent dans `src/utils/territory-cache.ts`. Les trois hooks restent séparés. Pas de nouvelle bibliothèque.
8. **Validation Supabase.** Aucune migration à jouer pour cette passe. Un futur compteur `interests_count` et un resserrement du « en cours » demandent une décision avant toute migration.
9. **Coût.** Le risque immédiat est le nombre d’appels territoriaux et le téléchargement des couvertures pleine taille. Les tarifs du jour n’ont pas été recalculés. À 40 000 ouvertures, deux RPC de pouls et de souvenirs en plus font 80 000 appels. Le cache les ramène vers une lecture par fenêtre de quelques minutes et par territoire, pas par focus.
10. **Avant les stores.** Mesurer les fonctions sur une copie, trancher l’affichage des événements qui durent des années, et peser les images. Le compteur d’intérêt n’est pas bloquant tant que la table reste petite.

## Tableau

Voir `BEFORE_AFTER.md`.
