# Plan de charge — non exécuté

Aucun test de charge n’a été lancé. La base liée sert déjà au développement. Les scénarios ci-dessous sont à jouer sur une copie isolée, avec un rôle autorisé à `EXECUTE` les fonctions.

## À mesurer

Pour Fontoy (49.3578, 6.2044) et Bordeaux (44.8378, -0.5792), rayons 5, 20, 40 et 80 km, trois exécutions après un appel d’échauffement :

- `get_territory_overview`
- `list_territory_memories`
- `list_territory_pulse`
- `list_map_viewport` sur la même emprise

Relever le temps d’exécution serveur, pas seulement `EXPLAIN` d’un fragment.

## Montée ensuite, toujours hors production

1. Copier les événements. Multiplier les intérêts jusqu’à 100 000, puis 1 million, répartis sur des événements du rayon et hors rayon.
2. Rejouer le fragment d’intérêt corrélé et une variante à compteur dénormalisé.
3. 100 sessions simultanées qui ouvrent l’accueil, puis 500, puis 1 000. Une ouverture = jauge + viewport + pouls, pas les souvenirs si le cache est frais.
4. Le vendredi 18 h et le passage à minuit ne se simulent qu’avec une horloge injectée. Ne pas avancer l’horloge de la base partagée.

Ne pas présenter ces étapes comme des résultats.
