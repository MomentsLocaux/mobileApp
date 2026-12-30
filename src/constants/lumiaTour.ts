export type LumiaTourStepId =
  | 'home'
  | 'widgets'
  | 'searchViews'
  | 'proposals'
  | 'map'
  | 'favorites'
  | 'menu'
  | 'headerProfile'
  | 'headerChat'
  | 'headerNotifications'
  | 'closing';

/** Control to spotlight for a given step. */
export type LumiaTourTargetId =
  | 'home'
  | 'widgets'
  | 'searchViews'
  | 'proposals'
  | 'map'
  | 'favorites'
  | 'menu'
  | 'headerProfile'
  | 'headerChat'
  | 'headerNotifications';

export type LumiaTourTargetRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
};

export type LumiaTourHref = '/(tabs)' | '/(tabs)/map' | '/(tabs)/proposals' | '/(tabs)/favorites';

export type LumiaTourStep = {
  id: LumiaTourStepId;
  title: string;
  body: string;
  /** Real UI control to reveal through the overlay. Omit for the closing beat. */
  target?: LumiaTourTargetId;
  href?: LumiaTourHref;
};

export const LUMIA_INTRO =
  'Je suis Lumia. Après la création de ton profil, je te montrerai où trouver tes premiers moments. Tu peux rejouer le tour dans les paramètres.';

export const LUMIA_TOUR_TARGET_RADIUS: Record<LumiaTourTargetId, number> = {
  home: 20,
  widgets: 20,
  searchViews: 22,
  proposals: 20,
  map: 20,
  favorites: 20,
  menu: 20,
  headerProfile: 20,
  headerChat: 20,
  headerNotifications: 20,
};

const LUMIA_TOUR_TAB_TARGETS = new Set<LumiaTourTargetId>(['home', 'proposals', 'map', 'favorites', 'menu']);

const LUMIA_TOUR_HEADER_TARGETS = new Set<LumiaTourTargetId>([
  'headerProfile',
  'headerChat',
  'headerNotifications',
]);

export function isLumiaTourTabTarget(id: LumiaTourTargetId | null | undefined): id is LumiaTourTargetId {
  return !!id && LUMIA_TOUR_TAB_TARGETS.has(id);
}

export function isLumiaTourHeaderTarget(id: LumiaTourTargetId | null | undefined): id is LumiaTourTargetId {
  return !!id && LUMIA_TOUR_HEADER_TARGETS.has(id);
}

/**
 * Android does not punch a spotlight hole (window coordinates drift from the icon).
 * The scrim stops before the chrome that owns the icon, and the icon is highlighted in place.
 */
export function lumiaTourAndroidScrimInsets(
  target: LumiaTourTargetId | null | undefined,
  opts: { tabBarHeight: number; headerClearance: number },
): { top: number; bottom: number } {
  if (isLumiaTourTabTarget(target)) {
    return { top: 0, bottom: Math.max(0, opts.tabBarHeight) };
  }
  if (isLumiaTourHeaderTarget(target)) {
    return { top: Math.max(0, opts.headerClearance), bottom: 0 };
  }
  return { top: 0, bottom: 0 };
}

type BuildOpts = {
  isProfessionnel: boolean;
  lumiaChat: boolean;
  dashboard: boolean;
};

export function buildLumiaTourSteps({ isProfessionnel, lumiaChat, dashboard }: BuildOpts): LumiaTourStep[] {
  const steps: LumiaTourStep[] = [
    {
      id: 'home',
      title: 'Ton accueil',
      target: 'home',
      href: '/(tabs)',
      body: dashboard
        ? 'Ici, tes widgets suivent ta commune et ton rayon. Tu peux chercher une sortie ailleurs sans déplacer ton accueil.'
        : 'Retrouve les sorties près de toi. Pour explorer une autre ville, ouvre Recherche.',
    },
  ];
  if (dashboard)
    steps.push({
      id: 'widgets',
      title: 'Choisis tes widgets',
      target: 'headerProfile',
      href: '/(tabs)',
      body: 'Dans « Quoi de neuf ? », les photos cerclées de couleur restent à découvrir. Maintiens le titre pour déplacer ou retirer le widget.',
    });
  if (!isProfessionnel)
    steps.push({
      id: 'proposals',
      title: 'Propositions',
      target: 'proposals',
      href: '/(tabs)/proposals',
      body: 'Fais glisser une affiche à droite pour aimer ou à gauche pour passer. Une simple pression ouvre la fiche.',
    });
  steps.push(
    {
      id: 'map',
      title: 'Recherche',
      target: 'map',
      href: '/(tabs)/map',
      body: 'Choisis un lieu, un rayon et une date. Affine les résultats par catégorie, puis sélectionne ton tri.',
    },
    {
      id: 'searchViews',
      title: 'De la liste à la carte',
      target: 'searchViews',
      href: '/(tabs)/map',
      body: 'En haut à droite, les trois lignes affichent la liste et l’icône de carte situe les sorties. Tes filtres restent actifs dans les deux vues.',
    },
  );
  if (!isProfessionnel)
    steps.push({
      id: 'favorites',
      title: 'Ton agenda',
      target: 'favorites',
      href: '/(tabs)/favorites',
      body: 'Touche le cœur d’une sortie pour la retrouver à la bonne date. Tu peux ensuite parcourir tes semaines.',
    });
  steps.push({
    id: 'menu',
    title: 'Profil et réglages',
    target: 'menu',
    href: '/(tabs)',
    body: 'Ton portrait en bas à droite ouvre le menu. Retrouve ton profil et les paramètres pour régler tes alertes ou rejouer ce tour.',
  });
  if (!isProfessionnel) {
    steps.push({
      id: 'headerProfile',
      title: 'Ton profil',
      target: 'headerProfile',
      href: '/(tabs)',
      body: 'Ton portrait dans l’en-tête ouvre directement ton profil. Tu peux y modifier tes informations.',
    });
    if (lumiaChat)
      steps.push({
        id: 'headerChat',
        title: 'Une question ?',
        target: 'headerChat',
        href: '/(tabs)',
        body: 'Touche mon portrait pour discuter avec moi. Demande-moi par exemple une idée pour ce week-end.',
      });
    steps.push({
      id: 'headerNotifications',
      title: 'Tes notifications',
      target: 'headerNotifications',
      href: '/(tabs)',
      body: 'La cloche regroupe tes notifications. Tu peux les consulter ici quand tu veux.',
    });
  }
  steps.push({
    id: 'closing',
    title: 'À toi de jouer',
    href: '/(tabs)',
    body: dashboard
      ? 'Commence par choisir tes widgets ou ouvre Recherche pour préparer ta prochaine sortie.'
      : 'Ouvre Recherche pour trouver ta prochaine sortie, en liste ou sur la carte.',
  });
  return steps;
}

/** Leave the highlighted control visible, even with a large text scale. */
export function tourPanelBounds(
  height: number,
  safeTop: number,
  safeBottom: number,
  target?: LumiaTourTargetRect,
) {
  const top = safeTop + 12;
  const bottom = safeBottom + 12;
  if (!target || target.y < 0 || target.y + target.height > height) return { top, bottom };
  const above = target.y - 12 - top;
  const below = height - bottom - target.y - target.height - 12;
  if (Math.max(above, below) < 144) return { top, bottom };
  return above > below
    ? { top, bottom: height - target.y + 12 }
    : { top: target.y + target.height + 12, bottom };
}
