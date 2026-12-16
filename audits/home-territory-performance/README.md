# Audit de performance — accueil Mon territoire

16 décembre 2026. Branche `feat/home-territory-lot1`. Aucune migration n’a été appliquée. Aucun test de charge. Aucun commit.

Les chiffres marqués « mesuré » viennent d’un `EXPLAIN ANALYZE` unique, cache chaud, rôle de lecture, sur `moments-locaux-dev` (`prymkgkafaovhzopslea`). Ce n’est pas une médiane de la fonction déployée, et ce n’est pas une mesure sur téléphone.

| Document | Contenu |
| --- | --- |
| `BASELINE.md` | Volumétrie et temps mesurés avant changement |
| `SQL_ANALYSIS.md` | Plans du comptage d’intérêt |
| `OPTIMIZATIONS.md` | Ce qui a été modifié dans l’app |
| `BEFORE_AFTER.md` | Comparaison |
| `LOAD_TEST_PLAN.md` | Ce qui reste à exécuter hors de cette base |
| `PERFORMANCE_AUDIT.md` | Synthèse et réponses |
| `REMAINING_RISKS.md` | Risques laissés ouverts |
