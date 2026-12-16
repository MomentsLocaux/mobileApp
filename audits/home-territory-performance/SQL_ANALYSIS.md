# Analyse SQL du pouls

## Ce que fait le code actuel

Pour la ligne « personnes intéressées », `list_territory_pulse` compte `event_interests` une fois par événement du rayon. Le plan mesuré à Bordeaux, 80 km, confirme 1 204 exécutions de l’index `idx_event_interests_event_id`. Chaque passage est un index only scan. Avec 27 intérêts en cache, ces 1 204 passages coûtent une petite partie des 33,2 ms. Le gros du temps est le bitmap géographique sur `events` (`idx_events_location` et `events_map_pub_ends_idx`), qui écarte ensuite 5 232 lignes.

Le seuil reste 10. Aucun nom n’est lu. La requête ne renvoie rien tant qu’aucun événement n’atteint ce seuil.

## Pourquoi les deux variantes ne sont pas déployées

La jointure après matérialisation du rayon a été plus lente : 56,0 ms contre 33,2 ms. Elle relit quand même l’index d’intérêt pour chaque événement du rayon.

L’agrégation de toute la table d’intérêt est à 0,25 ms aujourd’hui parce que la table tient dans 7 pages. À 100 000 ou 1 million de marques, ce plan agrège toute la table à chaque ouverture. C’est l’optimisation qui ne vaut que sur une table presque vide. Elle n’est pas retenue.

Un compteur dénormalisé sur `events` éviterait les deux plans. Il n’existe pas. Le maintenir demanderait un trigger sur chaque intérêt, une migration, et une validation. Ce n’est pas fait.

## Blocages et durées

La fonction SQL du pouls ne filtre pas les auteurs bloqués. Le client retire la ligne « souvenir » si elle n’est pas dans la liste des moments vécus, et cette liste applique le blocage dans les deux sens. Les autres lignes du pouls sont des événements publics, pas des publications d’un auteur.

Un événement sans `ends_at` n’est « en cours » que s’il a commencé dans les deux dernières heures. Un événement dont la fin est dans plusieurs années reste « en cours » pendant toute cette période. C’est le cas de la soirée de jeux `8ddd804b-44ad-4bf1-a217-b2105fb015f2` : du 1er février 2025 au 1er février 2030. La règle temporelle validée n’a pas été changée.

## Décision

Aucune migration. Le fragment actuel est sous l’objectif de 150 ms sur la volumétrie réelle. Le changer maintenant n’a pas de gain mesuré qui survive à la croissance des intérêts.
