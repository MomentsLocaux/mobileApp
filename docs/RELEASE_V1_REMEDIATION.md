# Suivi de recette V1 du 23 décembre 2026

**Décision maintenue en NO GO stores.** Le périmètre couvre REL-01 à REL-06. Les autres critères de l’audit de recette restent ouverts.

## Ordre de diffusion de REL-02

1. Supabase `moments-locaux-prd` a reçu la migration `20261223110357_rel02_event_review.sql`, review-media v1, generate-event-cover v8 et delete-account v13. Contrôle après déploiement effectué sur les deux politiques, les deux triggers, les droits RPC et le bucket privé vide. Une demande anonyme sur un chemin synthétique a renvoyé 404.
2. Console web publiée sur main le 23 décembre 2026. Vercel confirme le succès du déploiement Production 8788937744 pour le commit `0fa3da3`. Les contrôles isolés couvrent dépôt simulé, aperçu, approbation, retrait, restauration, réouverture et refus. La session réelle reste à vérifier derrière la protection Vercel. Le compte modérateur actif lit le fichier avec sa session. Le navigateur libère l’URL locale à la fermeture de l’aperçu. Vérifier la liste et le détail pour les deux types de fichiers. L’ancienne console ne sait pas afficher un dépôt privé en attente.
3. Recompiler le mobile avec Expo Crypto. Les anciens clients et les anciens fichiers conservent leur fonctionnement public. Seuls les nouveaux dépôts via la contribution photo et l’analyse d’affiche passent par event-review. Les autres couvertures, générations IA et galeries suivent leurs circuits antérieurs. Recenser ces circuits et les anciennes URL avec le responsable des données avant toute extension ou reprise.
4. Recette sur binaires signés avec comptes QA autorisés et images synthétiques. Isoler la diffusion, les alertes et les notifications avant tout essai de publication en PROD. Si cette isolation manque, garder le scénario de publication en simulation. Vérifier séparément le propriétaire, le modérateur et un tiers. Une affiche doit rester visible sur le formulaire et exploitable par l’analyse et la génération. Le lien signé de vision expire après 300 secondes et ne doit pas figurer en base. Vérifier également l’ouverture d’un brouillon après redémarrage.
5. Avec un tiers, vérifier le refus avant validation, après refus, après retrait de galerie, en cas d’annulation et pour un événement privé. Attendre une image JPEG après validation sur événement public publié et présence en galerie pour une contribution. Vérifier les réponses réseau sur session neuve. Un fichier déjà téléchargé ne peut être repris à son lecteur.
6. Arrêter la diffusion du nouveau client si un aperçu ou un droit échoue. Maintenir le stockage privé et suspendre la lecture publique de review-media en cas de fuite. Conserver les références et les journaux de décision.

### Conservation et nettoyage

Le quota est consulté avant le dépôt d’une photo. Un abandon, une erreur après upload ou un refus peuvent laisser un objet privé. La suppression de compte prend en charge les deux nouveaux préfixes du titulaire. Aucun nettoyage automatique des abandons n’est activé. Faire valider la durée de conservation et l’inventaire par le responsable des données. Relever uniquement les chemins du lot QA et leurs identifiants. Exclure les brouillons actifs, dossiers en attente et références conservées ou publiées. Après accord humain sur la liste exacte, passer par l’API Storage puis contrôler l’absence de chaque objet et archiver les totaux. Ne jamais purger le bucket entier.

### Preuves reproductibles

- `node scripts/qa/rel02-clients.cjs` accepte en argument le chemin du dépôt de la console. Le test utilise un stockage simulé.
- `node scripts/qa/rel02.cjs` nécessite @electric-sql/pglite accessible via NODE_PATH. Il exécute la migration en mémoire avec des rôles et données fictifs.
- `deno test supabase/functions/review-media/index_test.ts` vérifie le filtrage HTTP avec un transport simulé. Deno check passe sur les trois fonctions.
- Le build web passe. Le lint global signale une erreur existante dans GlobalSearch.tsx et cinq avertissements.
- TypeScript, lint mobile (41 avertissements), 602 tests du répertoire de travail, Expo config, contrôle statique natif et export Metro iOS/Android passent. Les exports JavaScript ne prouvent ni le contenu ni la signature des archives.

## REL-01 et REL-03 à REL-06

- REL-01. Vérifier Google, Apple, récupération et démarrage à froid sur les deux systèmes, puis l’échec contrôlé sans primitive d’aléa.
- REL-03. Voir la [qualification des 24 paquets élevés](REL_03_EXPOSITION.md). Les 22 écarts Expo sont corrigés. Audit npm complet de 49 à 36 paquets signalés, dont 0 critique, 24 élevés et 12 modérés. Aucune dérogation accordée. Le responsable mobile doit qualifier les entrées SVG (css-what, domutils) et les liens (decode-uri-component). Le responsable build doit qualifier image-size, plist, glob, minimatch et tar dans Metro, Xcode, ESLint et Expo. Vérifier les chemins réellement embarqués, tester les mises à niveau majeures sur branche dédiée et réexécuter npm audit, y compris avec --omit=dev. Éviter les substitutions forcées de versions majeures.
- REL-04. Expo Doctor 17/18. Les dossiers natifs versionnés nécessitent une comparaison manuelle avec la config Expo. Contrôler les variables EAS, les IDs publicitaires, la cible, les versions distantes et les symboles depuis un checkout propre.
- REL-05. Contrôler le certificat de l’AAB, le manifeste fusionné, le sélecteur système, la localisation en arrière-plan et les bibliothèques sur appareil avec pages de 16 Ko.
- REL-06. Vérifier les droits push de l’archive TestFlight, la réception effective, la concordance du manifeste de confidentialité avec ATT et les SDK ainsi que la révocation Apple à la suppression du compte.
