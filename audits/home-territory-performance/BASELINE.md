# Baseline

Mesures du 16 décembre 2026, vers 13:15 heure de Paris. Base liée de développement. Pas de concurrence, pas de réseau mobile.

## Volumétrie mesurée

| Donnée | Volume |
| --- | --- |
| Événements | 122 942 |
| Événements publiés, publics, géolocalisés | 117 776 |
| Publications d’album | 6 |
| Marques d’intérêt | 27 |
| Pépites | 2 |
| Colonne `events.interests_count` | absente |

Index déjà présents : `idx_events_location` (GIST), `events_map_pub_ends_idx`, `idx_events_published_public`, `idx_event_interests_event_id`, `idx_event_interests_user_id`. Aucun index nouveau n’a été ajouté.

## Fragment « personnes intéressées », Bordeaux, 80 km

Requête équivalente au `SELECT` d’intérêt de `list_territory_pulse`, pas l’appel de la fonction. Une exécution.

| Stratégie | Exécution | Planification | Sous-plans d’intérêt | Buffers partagés lus en cache | Lignes retournées |
| --- | --- | --- | --- | --- | --- |
| Comptage corrélé, code actuel | 33,2 ms | 32,9 ms | 1 204 | 7 208 | 0 |
| Jointure après matérialisation du rayon | 56,0 ms | 32,6 ms | 790 lectures d’index | 6 855 | 0 |
| Agrégation de toute la table d’intérêt, puis jointure | 0,25 ms | 33,1 ms | 0 | 13 | 0 |

Le rayon contient 790 événements encore ouverts dans la fenêtre de 14 jours. Aucun n’atteint 10 intérêts.

La planification à ~33 ms est celle d’`EXPLAIN`, payée à chaque explication. Elle n’est pas le temps d’un appel de fonction dont le plan est déjà en cache de session.

## Fonctions déployées

`list_territory_pulse`, `list_territory_memories` et `get_territory_overview` n’ont pas été rejouées : le rôle de mesure n’a pas `EXECUTE`, et un `GRANT` même annulé n’a pas été utilisé. Les médianes du premier audit (pouls 44,9 ms à Fontoy 80 km, 45,7 ms à Bordeaux 80 km) restent une hypothèse non reproduite ici.

## Téléphone, images, FPS, publicité

Non mesuré.
