# UI-CATEGORIES-001 — catégories, contours et durée

Demande utilisateur du 2 octobre 2026. Branche : `fix/category-visuals-and-duration`.
Référence locale, aucun ticket Jira créé dans cette intervention.

## UI-CATEGORIES-003 · Symboles partagés

[Planche interactive](../ui-icons/comparatif.html) · [Dix icônes et épingles](icons.png) · [Filtres](category-rows.png)

Les dix tracés de `src/constants/category-paths.json` remplacent les illustrations de UI-CATEGORIES-002. Le registre de l’application et les épingles utilisent la même grille de 24 unités. Le fond des filtres conserve la couleur de la taxonomie. Sur la carte, le disque blanc assure le contraste du symbole sombre, y compris pour le jaune.

Après installation des outils décrits plus bas, lancer `node audits/ui-categories/render-icons.cjs` avec CATEGORY_TOOLS défini pour reconstruire les trois densités et la planche. Le contrôle vérifie les dimensions des PNG, les trois tailles du comparatif et la largeur de 320 px.

## Changements

- Complément agenda : accès aux filtres dans l’en-tête, compteur des familles actives et `MapFiltersSheet` en contexte agenda. Catégories/sous-catégories/durée dans un brouillon local ; le calendrier conserve la maîtrise des dates. `filterAgendaContentEvents` applique les mêmes contraintes aux listes, compteurs, repères, plage aimée et carte, sans exclure les événements passés ni modifier les favoris. Un résultat vide invite à modifier les filtres. Les filtres de découverte ne sont pas modifiés.
- Complément utilisateur sur la même branche (UI-CATEGORIES-001) : `AgendaScreen` affiche « On prépare ton agenda… » pendant le chargement, en cohérence avec le tutoiement du sous-titre.
- `MapDiscoveryEventCard` (feed, row, spotlight), `EventCard` et `HomeEventVisual` : contour de catégorie au-dessus de la couverture, sans interception des appuis. Le contour normal mesure 1,5 px ; la sélection feed reste renforcée.
- `category-visuals.ts` : pictogrammes vectoriels simplifiés correspondant aux dix silhouettes de la carte. Masques, panier à anse, ourson et cloche de service dessinés sur la grille Lucide ; note, pousse, livre, haltère, maison et étoiles partagent cette famille. Les PNG des marqueurs cartographiques ne changent pas.
- Consommateurs couverts par le registre : création/suggestion (`CategorySelector`), onboarding/préférences (`OnboardingThemesStep`), badges de notifications, placeholders. Conversion des anciens usages PNG hors carte (`HomeCategoryGlyph`, badge de carte) et de l’emoji de repli des propositions. Le placeholder résout aussi les UUID de catégorie.
- `CategoryFilterSelector` : présentation identique dans `SearchBar` et `MapFiltersSheet`, couleurs de catégorie, texte lisible, cibles de 44 px, libellés pouvant revenir à la ligne. La désélection d’une catégorie retire ses sous-catégories du brouillon.
- `EventDurationSelector` partagé : « Sur combien de jours ? », choix multiples 1–3 / 4–14 / 15+ jours. Il s’agit de la durée totale de l’événement, pas du temps passé sur place. Absence de sélection = toutes les durées. « Quoi » modifie le brouillon existant et son résumé ; application, annulation et réinitialisation suivent le circuit existant.
- Inventaire `docs/CHARTER_UI_SURFACES.md` mis à jour. Aucun changement serveur, migration ou configuration de build.

## Vérifications

- `npm run typecheck` : succès.
- `npm run lint` : 0 erreur, 42 avertissements préexistants.
- `npm run test:filters` : 389 tests réussis, dont deux nouveaux tests sur le filtrage de l’agenda : intersection catégorie/sous-catégorie/durée, conservation des événements passés, absence de mutation, cohérence calendrier/plage/liste.
- `node audits/ui-categories/build.cjs`, puis `node audits/ui-categories/verify.cjs` : revue isolée React Native Web avec Chrome. Sélection individuelle, tout sélectionner/désélectionner, durées multiples et retour à aucune sélection ; cibles des catégories ≥ 44 px ; absence de débordement horizontal à 320/390/430 px ; approximation de texte à 200 % ; les appuis sur les trois variantes de carte atteignent leur action d’ouverture.
- Captures `selectors-*.png` : composants réels, police de l’app. Les dépendances natives/backend sont remplacées uniquement dans cette fixture ; la couverture est une surface opaque simulée pour vérifier le contour. Aucun réseau externe ou donnée personnelle.
- `git diff --check` : succès.
- `node audits/ui-categories/build.cjs --agenda`, puis `node audits/ui-categories/verify-agenda.cjs` : modale réelle avec mouvement/safe area simulés, ouverture/fermeture, abandon du brouillon, enregistrement, retrait des sous-catégories devenues incompatibles, réinitialisation annulée puis enregistrée ; captures à 320/390 px ; section des dates toujours présente en contexte carte.

## Limites de validation

Pas de validation sur appareil iOS/Android ni de parcours complet connecté. Les annonces VoiceOver/TalkBack, Dynamic Type natif et l’application/annulation de la recherche complète restent à contrôler sur appareil. La transaction de la modale agenda est vérifiée dans la fixture. Les boutons cœur sont remplacés dans la fixture ; leur comportement applicatif n’est pas modifié. Aucun nouveau ticket nécessaire identifié.

Des modifications concurrentes de `src/types/database.ts` et de fichiers Supabase sont apparues dans le workspace pendant cette intervention. Elles ne font pas partie de ce travail ; aucune migration n’a été exécutée par cette intervention.

## UI-CATEGORIES-002 · Filtres de carte et pictogrammes

[Les dix lignes de catégories](category-rows.png) · [Aperçu de la modale](map-filters.png)

Le sélecteur partagé affiche une catégorie par ligne dans la carte, l’agenda et la recherche « Quoi ». Les dix dessins de `CategoryGlyph` suivent les clés de la taxonomie et reprennent la couleur de chaque catégorie. Le mode sélectionné ajoute une coche, une bordure et un fond menthe. Les épingles, les notifications et les autres usages des catégories gardent leurs visuels actuels.

Dans les filtres de carte, seule la distance parcourue après le retour en haut compte pour fermer. La fermeture suit le même chemin que la croix. Seul « Enregistrer » applique le brouillon. Une remontée rapide de la liste sans traction supplémentaire, un geste interrompu ou un déplacement trop court conservent la modale.

### Reproduire les contrôles

Depuis la racine du dépôt, avec Chrome installé sur macOS, les outils de revue peuvent être installés hors du projet.

```sh
npm install --prefix /private/tmp/ml-category-qa --no-package-lock --no-audit --no-fund --ignore-scripts esbuild@0.25.12 playwright-core@1.55.1
export CATEGORY_TOOLS=/private/tmp/ml-category-qa/node_modules
export CATEGORY_SHOTS=/private/tmp/ml-category-qa
node audits/ui-categories/build.cjs
node audits/ui-categories/verify.cjs
node audits/ui-categories/build.cjs --agenda
node audits/ui-categories/verify-agenda.cjs
```

La vérification web utilise les composants React Native Web avec données fictives et couleurs de repli. Elle couvre les largeurs de 320, 390 et 430 px, un texte agrandi à 200 %, les choix multiples et l’abandon du brouillon. Les mouvements sont simulés par des valeurs de défilement et de déplacement transmises aux fonctions du composant. Les tests de seuil se trouvent dans `src/utils/filter-sheet-pull.test.ts`.

Sur iOS et Android, vérifier encore le passage du défilement natif au geste de fermeture dans un même mouvement, la réduction des animations, le calendrier des dates et le retour à la carte après abandon ou enregistrement.
