# Avant / après

| Problème | Priorité | Avant | Après | Gain | Statut |
| --- | --- | --- | --- | --- | --- |
| Comptage d’intérêt corrélé, Bordeaux 80 km | P0 | 33,2 ms, 1 204 sous-plans, mesuré | 56,0 ms en jointure de rayon, 0,25 ms en agrégeant les 27 intérêts | La variante rapide ne tient que sur une table vide | Non déployé |
| Appels souvenirs + pouls à chaque focus | P0 | 2 RPC à chaque retour sur l’accueil, lu dans le code | 0 RPC tant que le cache de 3 à 5 min est frais | Jusqu’à 2 RPC évitées par retour | Corrigé dans l’app |
| Radar relancé après 45 s | P0 | 45 s | 2 min | Moins d’appels `list_map_viewport` | Corrigé dans l’app |
| Jauge relancée après 3 min | P0 | 3 min | 5 min | Moins d’appels `get_territory_overview` | Corrigé dans l’app |
| Pépite à chaque retour au premier plan | P1 | 1 RPC + lecture événement | Au plus toutes les 10 min | Moins d’appels `get_territory_gem` | Corrigé dans l’app |
| Agenda et notifications à chaque focus | P1 | 3 lectures | Au plus toutes les 45 s | Moins de lectures privées | Corrigé dans l’app |
| Latence SQL p95 des fonctions | P0 | Non mesuré dans cette session | Non mesuré | — | Hypothèse précédente sous 50 ms |
| Premier contenu utile sur téléphone | P0 | Non mesuré | Non mesuré | — | Ouvert |
| Images transférées | P1 | Non mesuré | Non mesuré | Décodage liste plafonné à 400 px, même URL | Ouvert |
| Défilement | P1 | Non mesuré | Non mesuré | — | Ouvert |

Le gain en millisecondes SQL de la fonction déployée est non mesuré, parce que la fonction n’a pas été modifiée.
