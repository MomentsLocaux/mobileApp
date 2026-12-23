# REL-03 • Qualification du 23 décembre 2026

**Décision pour le candidat V1** — Aucun chemin mobile vers les fonctions vulnérables identifié dans les deux exports analysés. Deux risques restent à traiter sur les machines de développement et de build, avec Metro et les utilitaires d’archivage Expo. Aucun avis npm n’est supprimé ni accepté automatiquement.

Le contrôle porte sur le répertoire de travail mobile à partir de `7c44b20`, changements locaux compris, et sur le verrou npm de ce commit. Les exports Metro Hermes sont produits en mode production avec les variables locales. Les cartes de sources permettent de repérer les modules embarqués. Elles ne prouvent ni l’absence d’un appel dynamique ni la composition native d’un IPA ou AAB signé.

## Lecture des résultats

L’audit npm complet compte 24 paquets classés élevés, dont cinq directement visés par des avis et 19 signalés par propagation. Les 12 paquets modérés restent à suivre séparément. Quatorze des 24 paquets sont absents des deux exports JavaScript. Les dix autres incluent des modules Expo dont les dépendances signalées sont utilisées uniquement lors de la construction, et la chaîne de sérialisation des liens.

| Chaîne | Qualification et preuve | Responsable et condition de clôture |
|---|---|---|
| Liens | `expo-router/build/fork/getPathFromState.js` et `getPathFromState-forks.js` sont les deux seuls importateurs de query-string repérés dans les sources des deux exports. Tous deux appellent uniquement `stringify`. Cette fonction de la version 7.1.3 n’appelle pas le décodeur. Le code de décodage reste embarqué. | Mobile. Recontrôler les importateurs à chaque changement du routeur et tester les liens, OAuth et le retour à froid sur les binaires. Migrer vers une chaîne compatible hors plages signalées avant tout nouvel usage du décodage. |
| SVG | Ni css-select ni domutils dans les deux cartes. Aucune utilisation trouvée des composants de chargement SVG XML ou CSS dans app et src. | Mobile. Conserver les icônes locales et réévaluer avant tout traitement de SVG externes. |
| Configuration Apple | Le signalement plist vise la lecture binaire. Dans `simple-plist/dist/parse.js`, le binaire passe par bplist-parser. Seul le XML passe par plist 3.1.1 qui utilise DOMParser. Aucun de ces modules dans les exports. | Release iOS. Revoir la chaîne xcode à la prochaine mise à niveau et vérifier les fichiers de configuration produits. |
| Images de build | Metro 0.83.2 et 0.83.3 utilisent image-size pour les ressources locales. Risque résiduel pour la machine qui traite une ressource non fiable. Aucun module image-size présent dans les deux exports. | Build. Contrôler les nouvelles ressources dans les revues, isoler les builds et qualifier Metro avec image-size corrigé. Tester le chargement des ressources sur les deux OS. |
| Archives de build | Les utilitaires `@expo/cli/build/src/utils/npm.js` et `tar.js` importent tar. Seul `@expo/cli/build/metro-require/require.js` apparaît dans chaque export. Aucun module tar embarqué. | Build. Limiter les archives aux sources de confiance, isoler les tâches avec secrets, tester Expo CLI avec tar hors plages signalées. Vérifier le verrou, les exports et les builds EAS avant clôture. |

## Matrice des 24 paquets

Les valeurs iOS et Android comptent les entrées de chaque paquet dans les cartes de sources. Les liens renvoient aux avis de niveau élevé relevés par npm. Pour les autres lignes, la dernière colonne suit les dépendances classées élevées.

| Paquet | Version | iOS | Android | Chaîne | Avis directs ou dépendances élevées |
|---|---|---:|---:|---|---|
| @expo/cli | 54.0.28 | 1 | 1 | Configuration Apple et archives de build | @expo/config, @expo/config-plugins, @expo/metro-config, @expo/prebuild-config |
| @expo/config | 12.0.14 | 0 | 0 | Configuration Apple | @expo/config-plugins |
| @expo/config-plugins | 54.0.6 | 0 | 0 | Configuration Apple | xcode |
| @expo/metro-config | 54.0.17 | 0 | 0 | Configuration Apple | @expo/config |
| @expo/prebuild-config | 54.0.9 | 0 | 0 | Configuration Apple | @expo/config, @expo/config-plugins |
| css-select | 5.2.2 | 0 | 0 | SVG | domutils |
| decode-uri-component | 0.2.2 | 1 | 1 | Liens | [qr28-fpjm-wq7f](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) |
| domutils | 3.2.2 | 0 | 0 | SVG | [42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf), [67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) |
| expo | 54.0.38 | 33 | 33 | Configuration Apple | @expo/cli, @expo/config, @expo/config-plugins, @expo/metro-config, expo-asset, expo-constants |
| expo-asset | 12.0.14 | 12 | 12 | Configuration Apple | expo-constants |
| expo-constants | 18.0.14 | 3 | 3 | Configuration Apple | @expo/config |
| expo-dev-client | 6.0.21 | 0 | 0 | Configuration Apple | expo-dev-launcher, expo-manifests |
| expo-dev-launcher | 6.0.21 | 0 | 0 | Configuration Apple | expo-manifests |
| expo-linking | 8.0.12 | 6 | 6 | Configuration Apple | expo-constants |
| expo-manifests | 1.0.11 | 0 | 0 | Configuration Apple | @expo/config |
| expo-notifications | 0.32.17 | 50 | 52 | Configuration Apple | expo-constants |
| expo-router | 6.0.24 | 108 | 106 | Liens et configuration Apple | expo-constants, expo-linking, query-string |
| expo-splash-screen | 31.0.13 | 1 | 1 | Configuration Apple | @expo/prebuild-config |
| image-size | 1.2.1 | 0 | 0 | Images de build | [5p2g-fcmc-qvqq](https://github.com/advisories/GHSA-5p2g-fcmc-qvqq), [w3rx-r6r6-pgpr](https://github.com/advisories/GHSA-w3rx-r6r6-pgpr) |
| plist | 3.1.1 | 0 | 0 | Configuration Apple | [rwwr-mcmf-whxp](https://github.com/advisories/GHSA-rwwr-mcmf-whxp) |
| query-string | 7.1.3 | 1 | 1 | Liens | decode-uri-component |
| simple-plist | 1.4.0 | 0 | 0 | Configuration Apple | plist |
| tar | 7.5.24 | 0 | 0 | Archives de build | [25mm-r35j-6hgm](https://github.com/advisories/GHSA-25mm-r35j-6hgm), [mhqm-9wj8-w7r4](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4), [jmj2-9c5q-vw73](https://github.com/advisories/GHSA-jmj2-9c5q-vw73), [hqgx-p3r3-2cfg](https://github.com/advisories/GHSA-hqgx-p3r3-2cfg), [gvrf-jx37-rjv5](https://github.com/advisories/GHSA-gvrf-jx37-rjv5), [6wwr-g865-f46r](https://github.com/advisories/GHSA-6wwr-g865-f46r), [4pf9-5fpx-xmr6](https://github.com/advisories/GHSA-4pf9-5fpx-xmr6), [3wwj-8j6r-q339](https://github.com/advisories/GHSA-3wwj-8j6r-q339), [98v3-7xjr-fg83](https://github.com/advisories/GHSA-98v3-7xjr-fg83), [wpwg-r92p-fjjh](https://github.com/advisories/GHSA-wpwg-r92p-fjjh), [rgjp-p5j7-w36x](https://github.com/advisories/GHSA-rgjp-p5j7-w36x), [qv2w-fc3h-pm27](https://github.com/advisories/GHSA-qv2w-fc3h-pm27), [mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m), [ffhw-4r4q-5cwv](https://github.com/advisories/GHSA-ffhw-4r4q-5cwv), [7c32-79xj-j3jp](https://github.com/advisories/GHSA-7c32-79xj-j3jp), [72fp-85cc-g945](https://github.com/advisories/GHSA-72fp-85cc-g945), [xm6h-2993-3ch9](https://github.com/advisories/GHSA-xm6h-2993-3ch9), [9hmx-4f52-v64x](https://github.com/advisories/GHSA-9hmx-4f52-v64x), [5qxq-cgm8-6j7r](https://github.com/advisories/GHSA-5qxq-cgm8-6j7r), [343g-5v7x-x325](https://github.com/advisories/GHSA-343g-5v7x-x325), [9239-v992-p74f](https://github.com/advisories/GHSA-9239-v992-p74f) |
| xcode | 4.0.0 | 0 | 0 | Configuration Apple | simple-plist |

## Reproduction

1. Sur le candidat propre, lancer `npm ci`, puis conserver les résultats de `npm audit --json` et `npm audit --omit=dev --json` en distinguant les alertes et les erreurs réseau.
2. Vérifier les chaînes avec `npm ls query-string image-size tar plist domutils --all`. Refaire les exports avec `npx expo export --platform ios --platform android --source-maps --output-dir <répertoire-privé>`.
3. Pour chaque carte Hermes, compter les chemins de `sources` après le dernier segment node_modules et rechercher dans `sourcesContent` les importateurs directs. Examiner les usages et les adaptateurs du verrou. Garder les cartes hors des fichiers publics.
4. Refaire la comparaison sur les versions signées. Une nouvelle chaîne, un nouvel importateur ou une version différente exige une nouvelle qualification. Les résultats présents ne constituent pas une dérogation.

iOS — 4411 sources. Importateurs de query-string recensés par la recherche textuelle — `/node_modules/expo-router/build/fork/getPathFromState-forks.js`, `/node_modules/expo-router/build/fork/getPathFromState.js`.

Android — 4415 sources. Importateurs de query-string recensés par la recherche textuelle — `/node_modules/expo-router/build/fork/getPathFromState-forks.js`, `/node_modules/expo-router/build/fork/getPathFromState.js`.
