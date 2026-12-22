# Moments Locaux · Cohérence des icônes mobiles

**UI-ICONS-001 · 22 décembre 2026 · Audit de l’application Expo**

[Comparer les icônes à taille égale](comparatif.html) · [Inventaire par fichier et ligne](inventaire.csv) · [Charte des écrans](../../docs/CHARTER_UI_SURFACES.md#L87)

## UI-ICONS-002 · Actions intégrées

Les neuf usages validés partagent huit tracés dans `src/constants/brand-icon-artwork.ts`. Le cœur sert aussi aux notifications de J’aime. Les notifications d’abonnement conservent le personnage avec un signe plus. Ces deux symboles restent prioritaires quand une catégorie est renseignée. Les accès à l’agenda affichent une coche et les dates une barre horizontale. Les chevrons restent réservés au parcours des semaines, mois et publications.

## Mise à jour UI-CATEGORIES-003

La [planche](comparatif.html) distingue désormais les dix catégories intégrées et les neuf usages d’actions au trait arrondi. Le registre mobile et les épingles partagent les mêmes tracés. Les constats et comptages ci-dessous décrivent la version auditée avant cette évolution.

## Décision proposée

Conserver le **Duo végétal** pour les actions qui identifient Moments Locaux. Garder **Lucide** pour les outils, les informations et les catégories. L’utilisateur devrait reconnaître une action lorsqu’il passe de l’accueil à la fiche, puis à l’album. Le meilleur premier chantier est le parcours **ouvrir une sortie → aimer → partager → revenir**.

Les écarts les plus gênants concernent le sens des symboles et leur lisibilité. Le dessin des deux croix de fermeture est très proche. En revanche, la surface à toucher varie beaucoup. De même, un nouvel abonné et un « J’aime » peuvent avoir exactement le même symbole.

La [planche interactive](comparatif.html) reprend neuf comparaisons à partir des tracés SVG locaux. Ouvrir le fichier dans un navigateur et sélectionner 16, 22 ou 34 px. L’option « Contours seuls » permet d’isoler la forme. Les fonds et les états sont normalisés pour la comparaison.

## Corrections prioritaires

| Priorité | Écart observé dans le code | Correction et critère de validation |
|---|---|---|
| 1 · Sens | Dans les [notifications](../../src/screens/notifications/NotificationsInboxScreen.tsx#L149), `social_follow` et `social_like` renvoient tous deux `UserPlus`. Une catégorie, si elle existe, remplace le symbole du type. | Garder la personne avec un + pour « vous suit ». Afficher un cœur pour « a aimé un moment ». Donner priorité à l’action sociale dans ces deux cas. Tester avec et sans catégorie à la taille réelle de 12 points. |
| 1 · Accessibilité | Le [signalement](../../src/components/moderation/ReportReasonModal.tsx#L20) a une croix de 16 dans un bouton de 28 × 28, sans rôle ni libellé explicites. Le [panneau des J’aime](../../src/components/events/EventLikersSheet.tsx#L85) a une croix de 20 sans cadre tactile ni extension explicites. Le [partage](../../src/components/events/EventShareSheet.tsx#L194) ajoute 8 points de chaque côté. | Créer une commande de fermeture commune, avec cible de 44 × 44 et libellé « Fermer » contextualisé. Vérifier les bords de la cible, la lecture vocale et l’absence de conflit avec le glissement de la feuille. |
| 1 · Lisibilité | Au défilement de la [fiche](../../src/screens/events/EventDetailScreen.tsx#L1914), le partage passe du blanc à l’encre. Dans [EventHeartButton](../../src/components/events/EventHeartButton.tsx#L151), seul le compteur suit cette transition. Le contour du cœur reste blanc avec ombre sur le bandeau menthe. | Appliquer la même transition au contour du cœur. Garder le remplissage rouge à l’état actif. Contrôler en haut, à mi-course et en fin de défilement sur photo claire, sombre et absente. La perte de contraste est un risque à confirmer sur téléphone. |
| 2 · Identité | [Où sortir ?](../../src/components/search/MapDiscoveryEventCard.tsx#L80) utilise les deux symboles Duo de 22 points sur disques de 44. Les [publications](../../src/components/home/PublicationViewer.tsx#L177) utilisent un cœur Lucide de 25 et un partage à trois nœuds de 23. Le [souvenir](../../src/components/home/MemoryFeed.tsx#L183) utilise ce partage en 21. | Employer le même cœur et le même symbole de partage à bac pour les événements. Conserver les fonds adaptés au support et les menus de partage actuels. Vérifier que le partage ne déclenche jamais le cœur ni l’ouverture de la fiche. |
| 2 · Navigation | [En-tête commun](../../src/components/ui/ScreenHeader.tsx#L20) avec retour Duo 22, [réglages](../../src/components/settings/SettingsLayout.tsx#L31) avec chevron 22, [profil communautaire](../../src/screens/community/CommunityProfileScreen.tsx#L330) avec flèche Lucide 20. | Pour revenir à l’écran précédent, utiliser le retour Duo. Pour fermer une feuille, utiliser la croix. Réserver les chevrons aux séquences, à la pagination et au dépliage. Préserver les gestes et les destinations. |
| 2 · Actions du profil | Dans [Mon profil](../../app/(tabs)/profile.tsx#L226), « Mon agenda » utilise `CalendarHeart`. L’[onglet](../../app/(tabs)/_layout.tsx#L348) et la [carte](../../src/components/map/MapChromeActions.tsx#L89) emploient le calendrier Duo. Les réglages et la déconnexion changent aussi de dessin entre profil et tiroir. | Réutiliser les symboles Duo calendrier, réglages et déconnexion pour les mêmes destinations. Garder un calendrier descriptif distinct pour les dates. |
| 2 · Contraste | Les [réglages](../../src/components/settings/SettingsSectionCard.tsx#L52) utilisent le vert anis pour des traits fins. Dans les [filtres](../../src/components/filters/CategoryFilterSelector.tsx#L26), une catégorie non sélectionnée peut avoir une icône jaune sur un fond jaune très clair. | Utiliser l’encre ou le vert foncé sur fond clair. Pour les catégories, conserver la couleur de fond et choisir un tracé assez sombre. Vérifier notamment gastronomie, nature et marchés avec la taxonomie réelle. |
| 3 · Détails | La [fiche](../../src/screens/events/EventDetailScreen.tsx#L1541) indique date et lieu avec le Duo en 16. La [pépite](../../src/components/home/DailyGemCard.tsx#L88) utilise Lucide en 14 et [Mes moments](../../src/components/agenda/AgendaMoments.tsx#L94) en 16. | Partager une même ligne date et lieu en 16 points, 14 en mode compact. Réserver le calendrier Duo à la destination Agenda. Vérifier les grandes polices et les dates sur deux lignes. |

## Tour des autres surfaces

| Parcours | Constat et suite conseillée |
|---|---|
| Onglets, tiroir, carte et bouton + | La famille Duo est déjà bien implantée dans la [navigation](../../app/(tabs)/_layout.tsx#L290) et les [actions de carte](../../src/components/map/MapChromeActions.tsx#L89). Conserver le M de Propositions et le relief du [bouton flottant](../../src/components/events/ContributionFab.tsx). Son format de 56 points correspond à son rôle. |
| Accueil, carte et recherche | Le [territoire](../../src/components/home/TerritoryIntro.tsx#L26) présente la recherche Lucide. Le [contrôle de carte](../../src/components/map/MapSearchAreaControls.tsx#L41) utilise Duo. Prendre la loupe Duo pour lancer une recherche, garder la loupe simple dans le champ. Conserver les actions sans flèche décorative et le retour à l’appui. |
| Autres listes, calendrier et favoris | Le mode standard de [MapDiscoveryEventCard](../../src/components/search/MapDiscoveryEventCard.tsx#L172) conserve un partage compact à gauche et le cœur à droite. Le mode « Où sortir ? » les regroupe. Vérifier l’[agenda](../../src/components/agenda/AgendaEventRow.tsx) et le [prochain moment](../../src/components/home/NextMomentCard.tsx) avant toute généralisation. La position des badges et les gestes de retrait comptent. |
| Albums et souvenirs | [AlbumReactionChips](../../src/components/events/album/AlbumReactionChips.tsx#L10) et [MemoryFeed](../../src/components/home/MemoryFeed.tsx#L31) redéfinissent les trois réactions. Centraliser libellés, ordre et états. Conserver les réactions expressives. « J’aime cette photo » doit rester distinct de « Enregistrer cette sortie ». |
| Propositions et commentaires | [ProposalSwipeDeck](../../src/screens/proposals/ProposalSwipeDeck.tsx#L212) emploie le cœur Lucide plein en 30 pour une décision à prendre. [ProposalHistory](../../src/screens/proposals/ProposalHistory.tsx#L237) l’utilise comme état. Garder le grand format pour le geste, harmoniser le tracé. Dans les [commentaires](../../src/screens/events/EventEchoesScreen.tsx#L332), nommer l’objet aimé. |
| Connexion, inscription et obligations légales | Les [logos de connexion](../../src/components/auth/SocialLoginButtons.tsx#L14) justifient Ionicons. Le [courriel et le cadenas](../../src/screens/auth/LoginScreen.tsx#L181), l’[œil](../../src/components/ui/Input.tsx#L66) et les coches [inscription](../../src/screens/auth/RegisterScreen.tsx#L206) et [consentement](../../src/components/legal/LegalAcceptanceGate.tsx#L90) peuvent rejoindre Lucide. Conserver l’état et le libellé du mot de passe. |
| Onboarding, météo et catégories | Conserver les illustrations plus grandes et la [météo contextuelle](../../src/components/home/HomeWeatherBadge.tsx#L20). Les [thèmes](../../src/components/onboarding/OnboardingThemesStep.tsx#L94) et filtres partagent déjà le [référentiel de catégories](../../src/constants/category-visuals.ts#L82). Préserver sa correspondance avec les marqueurs. |
| Messagerie, récap et profil | Les [messages](../../src/screens/messages/ConversationsInboxScreen.tsx#L62), le [récap](../../app/notifications/digest.tsx#L65) et le [profil](../../app/(tabs)/profile.tsx#L155) réutilisent déjà ScreenHeader. Passer la cible du retour de 40 à 44 dans le composant commun et vérifier le centrage des titres. |
| Création et fonctions conditionnelles | Les [étapes de création](../../app/events/create/step-1.tsx#L388) utilisent des chevrons. Ceux qui signifient « étape précédente » sont légitimes. Vérifier les parcours selon les options activées avant de modifier des écrans secondaires. |

## Règles à adopter

| Usage | Dessin proposé | Taille du dessin |
|---|---|---|
| Navigation principale et actions identitaires | Duo végétal, avec le M pour Propositions | 22 à 26 points selon le conteneur |
| Retour, fermeture, cœur et partage | Duo, couleur adaptée au fond, même placement dans un même contexte | 22 points, cible de 44 minimum |
| Outils et informations | Lucide, trait standard | 20 pour un outil, 16 pour une information |
| Badge, métadonnée compacte | Forme simplifiée avec libellé associé | 12 à 14, sans faire du badge une cible isolée |
| Illustrations et action principale | Taille adaptée au rôle | Hors grille, à documenter |

**Poids des tracés.** [BrandIcon](../../src/components/ui/BrandIcon.tsx#L39) dessine un trait de 1,6 sur une grille de 26. Lucide utilise par défaut 2 sur 24. À taille égale de 22 points, cela représente environ 1,35 et 1,83 point de trait. L’écart explique pourquoi deux icônes alignées peuvent paraître de poids différent. Comparer les silhouettes par famille avant de réduire toutes les tailles.

**Couleurs.** D’après les [valeurs du thème](../../src/constants/theme.ts#L17), le contraste calculé du vert anis sur menthe vaut **2,36 pour 1**. Le vert foncé `primary[800]` sur menthe atteint **7,27 pour 1**, et l’encre sur anis **5,47 pour 1**. Ces calculs portent sur des couleurs opaques uniformes. Les photos, transparences et états désactivés nécessitent un contrôle visuel. Garder l’anis comme fond de commande avec pictogramme encre.

## Ordre de livraison proposé

1. **Corriger le sens et l’accès.** Distinguer les notifications, corriger les fermetures et contrôler le contraste du cœur au défilement. Petits changements isolables par écran.
2. **Harmoniser les actions récurrentes.** Partager les dessins cœur et partage dans la fiche, les cartes, les publications et les propositions. Vérifier états actif, inactif, en attente, visiteur et réduction des animations.
3. **Uniformiser la navigation et les informations.** Migrer le profil, les réglages, les retours, puis date et lieu. Garder les exceptions de marque, météo et réactions. Éviter un remplacement automatique global des chevrons ou de Lucide.

Pour la recette, vérifier sur iOS et Android une petite et une grande largeur, les textes agrandis, VoiceOver et TalkBack. Parcourir au minimum une carte avec et sans photo, une fiche défilée, un album, un signalement, un récap et les réglages. Vérifier que chaque commande est annoncée une seule fois et que le geste voisin ne part pas au toucher.

## Mesure et limites

Audit statique sur la branche issue de `354855f`, avec lecture des fichiers de travail. [Le script](inventory.cjs) analyse **612 fichiers TypeScript suivis par Git**, dont **294 TSX**, sous `src/` et `app/`. Tests et déclarations exclus. Le périmètre comprend des composants de démonstration et des écrans conditionnels. Aucun calcul de fréquence réelle d’usage.

| Emplacements JSX directs | Composants | Écrans sous src | Routes app | Total |
|---|---:|---:|---:|---:|
| Lucide | 234 | 97 | 33 | 364 |
| BrandIcon | 32 | 11 | 7 | 50 |
| Ionicons | 3 | 3 | 0 | 6 |
| **Ensemble** | **269** | **111** | **40** | **420** |

Les 420 appels directs sont répartis sur 136 fichiers. **30 tailles numériques** sont explicites, de 11 à 70, illustrations comprises. Les formats 16, 18, 20 et 22 représentent 264 appels. Onze tailles sont absentes ou calculées. Dix fichiers associent directement Lucide et BrandIcon.

Le CSV inclut aussi 34 appels indirects détectés par nom, 5 marques et 10 utilisations des composants cœur ou partage, soit **469 lignes de données**. Ces couches peuvent se superposer dans une seule commande. Les pictogrammes dynamiques, emojis, images, marqueurs natifs et compositions SVG ne sont pas tous identifiables par syntaxe. Les observations importantes ont été relues dans le code. L’audit ne valide ni le rendu sur téléphone ni la taille tactile effective après composition.

Pour régénérer le CSV depuis la racine du dépôt, exécuter `node audits/ui-icons/inventory.cjs`. Le comparatif HTML est autonome et figé à la date de l’audit. Aucun changement de code applicatif, de base de données ou de configuration.
