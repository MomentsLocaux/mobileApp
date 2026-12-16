# Optimisations implémentées

Uniquement dans l’application. Le design, les règles de sélection et les RPC déployées sont inchangés.

## Cache

| Ressource | Avant | Après | Contournement |
| --- | --- | --- | --- |
| Jauge | 3 min | 5 min | Tirer pour actualiser |
| Radar (`list_map_viewport`) | 45 s, déjà dédupliqué | 2 min, même déduplication | Tirer pour actualiser |
| Moments vécus | À chaque focus, retour au premier plan, et toutes les 5 min | 5 min, une requête en vol par clé | Tirer pour actualiser |
| Pouls | Même déclencheur que les souvenirs | 3 min | Tirer pour actualiser |
| Pépite | À chaque retour au premier plan | 10 min, la révélation écrit tout de suite | Tirer pour actualiser, ou révéler |
| Agenda, préférences, notifications | À chaque focus | 45 s si un appel a réussi | Tirer pour actualiser, ou après un échec de cœur |

La clé des souvenirs et du pouls contient le compte, le centre, le rayon et le drapeau album. Un changement de compte ou de territoire ne réutilise pas l’entrée. Huit entrées au plus. Les réponses d’un ancien territoire ne sont pas affichées : l’écran n’accepte que l’entrée dont la clé est celle du contexte courant.

Les souvenirs et le pouls partent après les interactions en cours, avec un délai de repli de 400 ms. La jauge, le radar et la publicité ne les attendent pas. La publicité n’a pas été déplacée.

## Ce qui n’a pas été ajouté

Pas de React Query. Pas de miniature serveur : la liste demande déjà un décodage à 400 px sur la même URL que la fiche. Pas de changement du seuil 10, ni de la pépite, ni du consentement publicitaire.
