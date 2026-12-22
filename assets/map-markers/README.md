# Les dix catégories Moments Locaux

Registre applicatif : `src/constants/map-marker-assets.ts`.

Les épingles utilisent les mêmes tracés que les filtres dans `src/constants/category-paths.json`. Les clés Mapbox historiques `category-marker-*` ne changent pas. Les pastilles de cluster restent les disques vectoriels de `CategoryEventMarker`.

## Palette peinte dans les épingles

| Catégorie | Fichier | Dominante |
| --- | --- | --- |
| Arts & Culture | `arts-culture` | `#743EE4` |
| Ateliers & Apprentissage | `ateliers-apprentissage` | `#6466E9` |
| Famille & Enfants | `famille-enfants` | `#4CA154` |
| Fêtes & Animations | `fetes-animations` | `#E87B35` |
| Gastronomie & Saveurs | `gastronomie-saveurs` | `#F3CE49` |
| Insolite & Éphémère | `insolite-ephemere` | `#9D59EF` |
| Marchés & Artisanat | `marches-artisanat` | `#4BA3E3` |
| Nature, Bien-être & Écologie | `nature-bienetre` | `#5EC269` |
| Sport & Loisirs | `sport-loisirs` | `#E14F62` |
| Vie locale & Citoyenne | `vie-locale` | `#4BA3E3` |

`primaryColor` dans le registre reste la couleur de taxonomie (pastilles, filtres). Les PNG ne sont pas teintés.

## Contrat d’asset

- PNG RGBA, transparence réelle, épingle centrée, pointe vers le bas.
- `slug.png` = 64 × 76, `slug@2x.png` = 128 × 152, `slug@3x.png` = 192 × 228. Canvas logique 64 × 76 pour Metro.
- Affichage : largeur 48 points (`iconSize: 48 / 64`), ancre `bottom`. Décalage vertical `2.5` pour poser la pointe (10 px transparents sur le canvas source de 304 px). Sélection × 1.566, même ancre.
- Hitbox de source 48 × 64. Le repli catégorie inconnue reste le symbole vectoriel, ancré au centre.
- Régénérer les épingles et la planche avec `node audits/ui-categories/render-icons.cjs` après avoir défini CATEGORY_TOOLS comme indiqué dans [la revue](../../audits/ui-categories/README.md). Le générateur utilise la palette de ce tableau.
