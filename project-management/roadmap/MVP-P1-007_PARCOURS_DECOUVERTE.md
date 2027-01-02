# Moments Locaux — De la première envie à la sortie retrouvée

Plan du 2 janvier 2027 · MVP-P1-007 · Revue UX du parcours particulier

## Résultat attendu

Une personne qui découvre Moments Locaux doit pouvoir trouver une sortie, la garder et la retrouver dans son agenda sans aide. Cible proposée de moins de 60 secondes à partir du premier accueil utilisable. Mesurer aussi le temps depuis le début de l’inscription, pour rendre visible le coût de la configuration.

Les priorités ci-dessous organisent ce chantier UX. Les blocages de publication suivis dans [P0_BLOCKERS.md](P0_BLOCKERS.md) restent prioritaires. Chaque ligne représente un ticket proposé, avec sa propre branche, sa revue et une livraison réversible. Les identifiants sont locaux au plan.

## Décisions produit

- Garder le cœur unique. L’ajout associe intérêt social et favori dans l’agenda. Le retrait enlève les deux. Aucune confirmation de participation, aucun second bouton, aucune modification du modèle de données.
- Afficher « À venir » dans l’agenda à la place de « Prévu » et « Prévus ». Conserver « En cours », « Passés », « Vécus », « Albums » et les identifiants internes. Conserver les autres libellés du cœur pendant ce chantier.
- Garder les cinq onglets, les widgets personnalisables, les deux modes de recherche et le tour complet de Lumia. Garder la charte menthe, encre et anis.
- Respecter les fonctionnalités activées selon le compte. Aucun déploiement Supabase prévu. Les expérimentations ci-dessous utilisent les données déjà disponibles.

## Lot 1 — Confiance et compréhension immédiate

### UX-01 · Premier cœur et agenda

Message proposé avec le portrait de Lumia, après le premier ajout réussi.

> **Ton coup de cœur est dans ton agenda ❤️**
>
> Les autres membres peuvent voir que cette sortie t’intéresse. Tu restes libre d’y aller ou non.
>
> **Voir mon agenda** · **Compris**

- Remplacer l’aide ponctuelle « Moment enregistré » par ce message. Laisser le choix de le fermer sans quitter la liste ni interrompre la série de propositions. « Voir mon agenda » ouvre la bonne date. Préserver la progression au retour.
- Aujourd’hui, la fiche et le swipe appellent `offerAgenda`. Recenser aussi l’accueil, les nouveautés, les listes de widgets, la recherche Liste/Carte, le tiroir, les profils, les résultats et l’historique des propositions. Raccorder tous les ajouts explicites à une seule notification de succès. Présenter le message au-dessus de la surface active, y compris dans une modale.
- Déclencher après confirmation des deux écritures, uniquement pour une nouvelle action volontaire. Exclure les retraits, annulations, réconciliations, restaurations, erreurs, simulations Lumia et actions invité non abouties. Après connexion, attendre le geste confirmé. Si l’utilisateur retire immédiatement son cœur, fermer le message devenu caduc.
- Réutiliser la persistance locale existante par compte et appareil. Dédupliquer les actions simultanées, vérifier le compte avant affichage, mémoriser après présentation effective. Proposition pour les anciens comptes ayant déjà vu l’aide : conserver leur marqueur et rendre l’explication consultable dans le tour complet. Une seule présentation sur tous les appareils nécessiterait de vérifier la disponibilité d’un état distant.
- Remplacer les deux libellés dans `src/components/agenda/AgendaMoments.tsx`. Vérifier les lecteurs d’écran, les cartes, l’aperçu Lumia, le passage en cours/passé et les événements de plusieurs jours. Ne pas remplacer « prévu » dans les phrases sans rapport.
- Références principales — `src/utils/event-heart.ts`, `src/services/agenda-intent.ts`, `src/hooks/useHomeFeed.ts`, `src/hooks/map/useMapSocialActions.ts`, `src/screens/events/EventDetailScreen.tsx`, `src/screens/proposals/ProposalsScreen.tsx`, `src/screens/agenda/AgendaScreen.tsx`.

**Recette** — Chaque surface peut produire le premier message. Deux ajouts rapprochés produisent un seul message. Après redémarrage, aucun doublon. Deux comptes sur le même téléphone restent indépendants. Une erreur partielle n’annonce jamais un succès. Le cœur et le compteur restent cohérents après retrait.

### UX-02 · Messagerie et confidentialité

Reprendre « Qui peut t’écrire ? », « Mes contacts mutuels » et « Tous les membres » dans le profil, les réglages, les badges, les refus de messages et le bilan. Expliquer que nom, ville et profil restent visibles aux membres. Vérifier séparément la visibilité géographique et la visibilité des personnes intéressées. Ne changer aucun droit d’accès.

**Recette** — Comparer les vues de deux comptes avec suivi absent, simple et mutuel. Les textes décrivent correctement qui voit quoi et qui peut écrire. Vérifier `OnboardingMessagingStep`, `ProfileVisibilityScreen`, `CommunityProfileScreen` et les paramètres.

### UX-03 · Repères géographiques

Distinguer « Mon territoire », « Autour de moi », « En exploration » et « Ma recherche ». Afficher la ville et le rayon quand ils s’appliquent. En exploration, fournir « Revenir chez moi ». Garder séparés le retour à l’accueil, le recentrage GPS et la restauration des derniers critères.

**Recette** — Avec une résidence à Fontoy, un GPS à Thionville, une exploration de Luxembourg et une recherche à Metz, chaque retour annonce et restaure le bon contexte. Refaire sans GPS et après redémarrage. Vérifier les limites utiles de la carte, le compteur du tiroir et le maintien des filtres. Partir de `HomeScreen`, `HomeSearchMenu`, `TerritoryIntro`, `app/(tabs)/map.tsx` et des stores de recherche.

## Lot 2 — Accélérer la première découverte

| Ticket | Mise en œuvre | Validation |
|---|---|---|
| UX-04 · Configuration | Garder profil et création d’avatar en premier. Rendre les informations facultatives plus discrètes. Conserver ville, catégories par défaut, accueil, messagerie, thèmes, rythme, permissions et bilan modifiable. Proposer seulement les autorisations pertinentes. | Le refus du GPS ou des notifications laisse continuer. La commune manuelle fonctionne. Revenir en arrière conserve les choix. Les préférences affichées correspondent à celles enregistrées. |
| UX-05 · Lumia express | Proposer au premier lancement cinq séquences sur l’accueil, Liste/Carte, cœur et masquage, agenda, Lumia. Offrir « Explorer directement » et « Tour complet ». Mutualiser les scènes avec les 17 étapes existantes et adapter aux fonctionnalités disponibles. | Le tour complet reste rejouable. Conserver les quatre onglets de l’agenda et l’ordre Lumia → Notifications → Profil. Agrandir la cible sur petit écran. Tester mouvement réduit, retour, passage et sortie « Tes envies prennent vie ». Aucune action de démonstration enregistrée. |
| UX-06 · Propositions immédiates | Afficher un résumé modifiable des envies, du lieu, du rayon et de la période. « C’est parti ! » lance la série. Garder les trois étapes de configuration derrière « Modifier mes critères ». Privilégier la reprise d’une série en cours. | Aucun critère inventé ou GPS imposé. Rendre la période par défaut explicite. Modifier un critère ne modifie pas le profil. Tester swipe, fiche, retour, masquage, historique, premier cœur et absence de résultats. Remplacer « Deck terminé » par « Tu as fait le tour ! ». |

Références — `src/utils/onboarding.ts`, `OnboardingScreen`, `src/constants/lumiaTour.ts`, `useLumiaTour`, `LumiaTourOverlay`, `TourTap`, `ProposalWizard`, `ProposalsScreen`, `proposalsStore`. UX-05 et UX-06 réutilisent UX-01. UX-06 reprend les repères de UX-03.

## Lot 3 — Simplifier les écrans du quotidien

| Ticket | Mise en œuvre | Validation |
|---|---|---|
| UX-07 · Accueil | Pour les nouvelles configurations, tester salutation, nouveautés, territoire, En ce moment / Ce soir, prochain moment, pépite, puis les autres widgets. Donner une signification aux chiffres et une action utile aux états vides. | Garder les compositions enregistrées, y compris les widgets retirés. Vérifier les petits widgets, l’appui long, le déplacement, la suppression, la restauration et les images de fond. |
| UX-08 · Navigation | Comparer les icônes actuelles avec des libellés courts et une variante où seul l’onglet actif est nommé. Tester « Envies » et « Explorer ». Distinguer menu du bas et profil du haut. Examiner le bouton + sur chaque surface. | Des utilisateurs trouvent propositions, recherche, profil et réglages sans le tour. Le + ne recouvre ni recentrage, ni commandes du tiroir, ni actions des cartes. Choisir la variante après observation. |
| UX-09 · Recherche | Donner la priorité aux critères, au switch Liste/Carte et au résultat. Montrer la restauration et le recentrage quand utiles. Regrouper les réglages secondaires. En cas de résultat vide, proposer rayon élargi, autre date ou suppression de filtres. | Changer de vue conserve les critères. Chaque suggestion modifie uniquement le paramètre annoncé. Distinguer chargement, erreur et absence de résultats. Aucun chiffre fictif. |
| UX-10 · Agenda | Conserver Mes moments, Calendrier, Suivis et Masqués. Alléger le deuxième niveau. Comparer les quatre sections actuelles avec « À venir / Passés / Mes souvenirs », en gardant Albums facilement accessible. | Aucun souvenir ni album perdu. Maintenir le calendrier, le profil des suivis, le réaffichage individuel et groupé. Distinguer l’agenda de l’app du calendrier du téléphone. |
| UX-11 · Fiches | Prioriser visuel, titre, date, lieu, prix et intérêt. Regrouper les informations secondaires. Tester une barre d’actions persistante sur fiche longue. Garder les actions des cartes aux mêmes positions. | Vérifier partage, itinéraire, calendrier, signalement, album et masquage. Dans les nouveautés, masquer passe à la suite. Sur fiche autonome, retour à l’écran précédent. Contrôler clavier et zones sûres. |

Références — `src/utils/home-preferences.ts`, `HomeDashboard`, `app/(tabs)/_layout.tsx`, `SearchBar`, `SearchControls`, `AgendaScreen`, `AgendaMoments`, `EventDetailScreen`, `EventPhotoActions`. Livrer UX-07 et UX-09 après UX-03. Reprendre les démonstrations Lumia dans chaque ticket qui change un écran.

## Lot 4 — Donner une raison de revenir et finir la recette

| Ticket | Mise en œuvre | Validation |
|---|---|---|
| UX-12 · Après la sortie | Tester sur l’accueil une invitation discrète après la fin d’un favori, avec « J’y étais » et « Finalement, non ». Proposer ensuite note, commentaire ou photo si disponible. | Aucune participation déduite du cœur. Aucune publication automatique. Ne pas relancer après réponse ou refus. Respecter le stockage local actuel des moments vécus. Aucun nouveau push. |
| UX-13 · Recommandations | Retracer la sélection réelle de chaque bloc Lumia. N’afficher une raison que lorsqu’un signal utilisé dans la sélection la justifie. | Un exemple vérifiable par règle. Une sélection populaire est présentée comme telle. Sans justification fiable, conserver un intitulé neutre. |
| UX-14 · Cohérence et accessibilité | Uniformiser tutoiement, termes, actions, erreurs et états vides. Distinguer préférences, autorisations système et alertes actives. Donner une alternative accessible au swipe et à l’appui long. | Vérifier contraste, texte agrandi, VoiceOver, TalkBack, mouvement réduit, tailles tactiles, clavier, refus des permissions et retour des réglages. |
| UX-15 · Fluidité et recette | Mesurer le démarrage et les transitions, notamment Recherche → Accueil et Recherche → Agenda. Vérifier les chargements, images de secours, défilements et changements de compte. | Sur iPhone et Android réels, filmer les transitions à froid et à chaud. Aucun écran blanc intermédiaire, ouverture accidentelle pendant un swipe ou affichage de données du compte précédent. |

Références — `src/services/agenda-memories.ts`, `AgendaMoments`, `EventAlbumScreen`, `HomeLumiaProposals`, résultats de recherche, [charte des surfaces](../../docs/CHARTER_UI_SURFACES.md) et [recette existante](../../audits/recette-v1/README.md).

## Exécution et mesure

1. Établir la référence sur le code actuel en préservant les travaux locaux de l’onboarding. Chronométrer une première visite et un retour. Noter les hésitations, les erreurs et les abandons.
2. Livrer UX-01 à UX-03 avant d’accélérer les parcours. Traiter les textes, l’accessibilité et les tests dès chaque ticket. Réserver UX-14 et UX-15 au contrôle transversal.
3. Mettre à l’essai séparément les variantes de navigation, d’agenda et de barre d’actions. Conserver chaque version actuelle si la variante réduit la réussite ou masque une action essentielle.
4. Comparer avant/après sur les mêmes tâches, avec nouveaux utilisateurs et habitués, commune rurale et ville dense, réseau lent et droits refusés. Mesurer temps jusqu’au premier cœur retrouvé, réussite sans aide, compréhension de la visibilité du cœur, accès aux propositions et récupération après zéro résultat. Utiliser une recette observée sans ajouter de collecte. Si les mesures existantes le permettent, suivre aussi le retour à sept jours.
5. Pour chaque changement applicatif, exécuter `npm run typecheck`, `npm run lint`, `npm run test:filters` et les tests ciblés. Vérifier la charte et les règles de surfaces. Pour toute configuration de livraison, ajouter `npx expo config`. Joindre les preuves iOS et Android à la revue. Tenir à jour les scénarios de recette.

Le premier incrément livrable est UX-01. Les arbitrages de présentation après essais concernent les libellés de navigation, la place des albums et la barre d’actions. Ils ne bloquent pas le démarrage.

## Mise en œuvre sur la branche feat/mvp-p1-007-decouverte

Les variantes sont regroupées sous MVP-P1-007 pour la revue. Les travaux ONBOARDING-001 déjà présents sont isolés dans le commit 5643cf8.

- **UX-01 à UX-03** — Le premier ajout confirmé présente Lumia une fois par compte sur cet appareil. Le marqueur antérieur reste valable. Tester la date dans l’agenda depuis une nouveauté et depuis une proposition, puis le retour. Comparer les droits de message entre deux profils et vérifier le retour d’une exploration à la ville habituelle.
- **UX-04 à UX-06** — Le profil avec avatar reste en premier. La visite express adapte ses étapes aux fonctions actives. Le tour complet et l’accès direct restent disponibles. Tester la sélection rapide avec une ville seule, puis sans ville ni GPS et avec une série en cours.
- **UX-07 à UX-11** — L’ordre par défaut préserve les configurations enregistrées. La barre nomme l’onglet actif et le menu. L’agenda conserve ses quatre sections, dont Albums. La fiche conserve le cœur et le partage accessibles pendant la lecture. Les actions pratiques précèdent la description. Comparer sur petit écran avec un titre long et une taille de texte agrandie.
- **UX-12** — Le widget du prochain moment permet une invitation pour le dernier favori éligible terminé depuis moins de 48 heures, hors exploration. Les réponses restent locales par compte, dans la limite des 100 dernières invitations traitées. Vérifier les deux réponses, la réouverture et la suppression du compte. Aucun envoi de notification ni publication automatique.
- **UX-13 à UX-15** — Vérifier l’explication de popularité avec et sans cœurs. Contrôler les gestes alternatifs au lecteur d’écran, les permissions refusées et le changement de compte. Filmer Recherche → Accueil et Recherche → Agenda à froid et à chaud sur iOS et Android, en modes Liste et Carte. Comparer le premier affichage utilisable et le temps jusqu’à la sortie retrouvée avec la version de référence.

Les tests de logique incluent `src/utils/agenda.test.ts` et les tests du tour. La visite express, le tour complet et l’accès direct ont été parcourus dans un aperçu web isolé. La recette native et la mesure auprès des utilisateurs restent à réaliser avant de conclure sur la fluidité et la cible de 60 secondes.
