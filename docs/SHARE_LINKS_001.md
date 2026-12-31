# SHARE-LINKS-001 — liens de lancement

Le partage d’une invitation utilise https://www.moments-locaux.com/fr/download et reste web. Un partage public d’événement utilise le même domaine et le chemin `/fr/events/{uuid}` ou `/en/events/{uuid}`. Le traitement Expo Router à froid et à chaud ne transmet que l’identifiant. Les permissions de lecture de la fiche restent celles de l’application.

## Avant la soumission

1. Dans les identifiants Apple Developer, activer Associated Domains pour `com.momentslocs.app`. Régénérer le profil de signature de distribution si nécessaire. Vérifier sur l’app signée l’identifiant `3CUP24C6QH.com.momentslocs.app` et le droit `applinks:www.moments-locaux.com`. Le modèle Personal Team n’est pas destiné à cette vérification.
2. Le site utilise par défaut le certificat public Google Play fourni pour `com.momentslocs.app` dans `src/app/.well-known/assetlinks.json/route.ts`. Laisser `PLAY_APP_SIGNING_SHA256` vide pour conserver cette valeur. Lors d’une rotation, cette variable remplace la liste par défaut. Inclure toutes les empreintes actives au format SHA-256, séparées par une virgule. Vérifier la réponse après déploiement.
3. Déployer le site avec les deux variables de disponibilité à `false`. Vérifier les deux réponses HTTP 200 JSON directes sur le domaine public et contrôler les identifiants. Le certificat Android doit correspondre à celui de la version distribuée par Play.
4. Générer les nouveaux builds natifs. Tester depuis un message sur TestFlight et le canal interne Play, application fermée puis ouverte. Vérifier que le lien d’un événement ouvre la bonne fiche, que le téléchargement et la réinitialisation du mot de passe restent web et que la page événement reste lisible sans installation.

```sh
curl -i https://www.moments-locaux.com/.well-known/apple-app-site-association
curl -i https://www.moments-locaux.com/.well-known/assetlinks.json
adb shell pm get-app-links com.momentslocs.app
```

## Dès la mise en ligne de chaque store

Vérifier la fiche publique hors compte de test, puis activer uniquement la variable concernée dans l’environnement de production du site et reconstruire le site.

| Fiche | Variable web |
| --- | --- |
| https://apps.apple.com/app/id6819327499 | `NEXT_PUBLIC_IOS_STORE_LIVE=true` |
| https://play.google.com/store/apps/details?id=com.momentslocs.app | `NEXT_PUBLIC_ANDROID_STORE_LIVE=true` |

Contrôler les deux langues sur mobile et ordinateur. Les pages de téléchargement redirigent uniquement le téléphone dont le store est disponible. La page événement garde ses boutons sans redirection forcée. Pour suspendre une redirection, remettre la variable à `false` et reconstruire le site. Aucun nouveau build mobile pour cette bascule.

Références : [Apple](https://developer.apple.com/documentation/xcode/supporting-associated-domains), [Android](https://developer.android.com/training/app-links/configure-assetlinks), [Expo Router](https://docs.expo.dev/router/advanced/native-intent/).
