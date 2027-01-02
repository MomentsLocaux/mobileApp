export type LumiaTourStepId =
  | 'welcome'
  | 'like'
  | 'home'
  | 'widgets'
  | 'searchViews'
  | 'hideEvent'
  | 'proposals'
  | 'map'
  | 'agendaMoments'
  | 'agendaCalendar'
  | 'agendaFollowing'
  | 'favorites'
  | 'menu'
  | 'headerProfile'
  | 'headerChat'
  | 'headerNotifications'
  | 'closing';

/** Static frame before the demo leaves the screen or removes its example. */
export function tourStillFrame(id: LumiaTourStepId): number {
  switch (id) {
    case 'proposals': return 910;
    case 'hideEvent': return 1550;
    case 'favorites':
    case 'menu':
    case 'headerProfile': return 1800;
    default: return 4900;
  }
}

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

export type LumiaTourStep = {
  id: LumiaTourStepId;
  title: string;
  body: string;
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
      id: 'welcome',
      title: 'Je suis Lumia !',
      body: 'Je te montre les gestes essentiels ou toute l’app, à ton rythme. Les exemples ne changent rien à ton compte.',
    },
    {
      id: 'home',
      title: 'Ton accueil',
      body: dashboard
        ? 'Maintiens un widget pour le déplacer ou le retirer. Pour « Quoi de neuf ? », maintiens le titre.'
        : 'Retrouve les sorties près de toi. Pour explorer une autre ville, ouvre Recherche.',
    },
  ];
  if (dashboard)
    steps.push({
      id: 'widgets',
      title: 'Ajuste ton accueil',
      body: 'Touche la roue dentée près de la loupe pour changer de modèle ou ajouter des widgets.',
    });
  if (!isProfessionnel)
    steps.push({
      id: 'proposals',
      title: 'Propositions',
      body: 'Glisse à droite pour aimer, à gauche pour passer. Touche pour ouvrir, fais un appui long pour masquer.',
    });
  steps.push(
    {
      id: 'map',
      title: 'Recherche',
      body: 'Ouvre Recherche et choisis un lieu, un rayon et une date. Tu peux ensuite filtrer par catégorie et trier les sorties.',
    },
    {
      id: 'searchViews',
      title: 'De la liste à la carte',
      body: 'Touche la carte en haut à droite, puis le repère pour retrouver la sortie. Tes filtres restent actifs.',
    },
  );
  if (!isProfessionnel)
    steps.push({
      id: 'hideEvent',
      title: 'Une sortie ne te tente pas ?',
      body: 'Maintiens la photo, puis confirme. Dans la liste ou le tiroir de la carte, glisse à gauche pour voir « Masquer ».',
    }, {
      id: 'like',
      title: 'Garde une idée de sortie',
      body: 'Le cœur garde la sortie dans ton agenda. Les autres membres peuvent voir ton intérêt, sans engagement de ta part.',
    }, {
      id: 'agendaMoments',
      title: 'Mes moments',
      body: 'Retrouve tes favoris dans ton agenda. Dans « Passés », touche « J’y étais » pour garder un souvenir de tes sorties.',
    }, {
      id: 'agendaCalendar',
      title: 'Calendrier',
      body: 'Touche « Mois » pour déplier le calendrier. Choisis une date marquée d’un point pour retrouver tes favoris du jour.',
    }, {
      id: 'agendaFollowing',
      title: 'Suivis',
      body: 'Retrouve les membres que tu suis. Touche leur portrait ou leur nom pour ouvrir leur profil.',
    }, {
      id: 'favorites',
      title: 'Masqués',
      body: 'Ouvre « Masqués » et touche « Réafficher ». Tu peux aussi sélectionner plusieurs sorties à la fois.',
    });
  steps.push({
    id: 'menu',
    title: 'Menu et réglages',
    body: 'Ton portrait en bas ouvre le menu. Dans Paramètres, règle tes alertes ou rejoue ce tour.',
  });
  if (!isProfessionnel) {
    if (lumiaChat)
      steps.push({
        id: 'headerChat',
        title: 'Une question pour Lumia ?',
        body: 'Sur l’accueil, touche mon portrait. Demande-moi par exemple une idée pour ce week-end.',
      });
    steps.push({
      id: 'headerNotifications',
      title: 'Tes notifications',
      body: 'Touche la cloche pour retrouver tes alertes et les nouvelles de ta communauté.',
    });
    steps.push({
      id: 'headerProfile',
      title: 'Ton profil',
      body: 'Ton portrait dans l’en-tête ouvre directement ton profil. Tu peux y modifier tes informations.',
    });
  }
  steps.push({
    id: 'closing',
    title: 'À toi de jouer',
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

/** Keep the same production scenes and honour account capabilities. */
export function expressTour(steps: LumiaTourStep[]): LumiaTourStep[] {
  const essential = new Set<LumiaTourStepId>(['welcome', 'home', 'searchViews', 'like', 'agendaMoments', 'headerChat']);
  return steps.filter(step => essential.has(step.id)).map(step => {
    if (step.id === 'like') return { ...step, body: 'Le cœur enregistre la sortie et montre ton intérêt aux membres. Pour la masquer, maintiens la photo.' };
    if (step.id === 'home' && steps.some(item => item.id === 'widgets'))
      return { ...step, body: 'Explore les nouveautés près de toi. Maintiens un widget pour le déplacer ou le retirer.' };
    return step;
  });
}
