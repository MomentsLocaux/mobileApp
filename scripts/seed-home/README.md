# Jeu de recette de Fontoy

**Le script cible la production.** La commande `npm run seed:home:preview` calcule le plan localement, sans se connecter à Supabase. Vérifier le nombre de profils et de sorties, les distances et les créneaux avant de décider d’un essai.

Les tests `node --test scripts/seed-home/run.test.mjs` couvrent la prévisualisation et le refus d’une écriture sans confirmation. Pour les scénarios entièrement hors ligne, utiliser la campagne de [recette V1](../../audits/recette-v1/README.md).

L’écriture de données de test peut rendre des sorties visibles et déclencher des notifications réelles. Obtenir la validation du lot et vérifier l’isolation des utilisateurs avant toute écriture. L’ajout et le nettoyage demandent le marqueur exact du lot. Le nettoyage sans confirmation simule les opérations. Sa liste de candidats est calculée à partir du plan local.

Conserver les identifiants dans le fichier local ignoré par Git. Ne jamais joindre ce fichier aux preuves de recette.
