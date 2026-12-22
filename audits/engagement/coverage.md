# ENG-006 · Couverture du 22 décembre 2026

Lecture de production avec [le diagnostic](../../supabase/diagnostics/eng_006_coverage.sql). Les trois cellules sont des exemples publics choisis pour comparer des densités différentes. Le point en mer est un témoin vide.

| Zone | km | 14 jours | Aujourd’hui | Soir | Demain | Week-end | Nouveautés 24 h |
|---|---:|---:|---:|---:|---:|---:|---:|
| Témoin mer | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| Témoin mer | 80 | 0 | 0 | 0 | 0 | 0 | 0 |
| Témoin mer | 40 | 0 | 0 | 0 | 0 | 0 | 0 |
| Témoin mer | 20 | 0 | 0 | 0 | 0 | 0 | 0 |
| Bitche | 5 | 1 | 0 | 0 | 1 | 0 | 0 |
| Bitche | 20 | 13 | 8 | 8 | 9 | 10 | 0 |
| Strasbourg | 5 | 40 | 18 | 18 | 19 | 15 | 0 |
| Strasbourg | 20 | 83 | 48 | 48 | 48 | 44 | 0 |
| Bitche | 40 | 109 | 74 | 71 | 75 | 61 | 0 |
| Strasbourg | 40 | 242 | 158 | 156 | 152 | 151 | 0 |
| Bitche | 80 | 394 | 262 | 258 | 259 | 232 | 5 |
| Strasbourg | 80 | 531 | 328 | 321 | 327 | 310 | 1 |

Examiner en premier Bitche pour les petits rayons. Une absence de publication en 24 h peut être normale avec des imports par lots. Comparer les journaux du dernier import réussi par source et le résultat global avant de conclure à un incident. Comparer chaque jour à heure fixe avec la même position et le même rayon. Le rapprochement des doublons utilise le titre, la date et le lieu. Sans heure de fin, le diagnostic suppose la fin de journée. Les horaires détaillés, les récurrences et les limites de chargement mobiles peuvent donc expliquer des écarts. Validation sur appareil encore à effectuer.
