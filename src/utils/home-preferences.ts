import {
  DISCOVERY_DEFAULT_RADIUS_KM,
  DISCOVERY_MIN_RADIUS_KM,
  HOME_NEARBY_MAX_RADIUS_KM,
} from '../constants/filters';

type HomePlace = { center: { latitude: number; longitude: number } | null; label?: string; radiusKm: number };
export const defaultPlace: HomePlace = { center: null, radiusKm: DISCOVERY_DEFAULT_RADIUS_KM };

export function parseHomePlace(raw: unknown): HomePlace {
  const place = raw as Partial<HomePlace> | null;
  const radiusKm = place?.radiusKm;
  if (
    !place ||
    typeof radiusKm !== 'number' ||
    !Number.isFinite(radiusKm) ||
    radiusKm < DISCOVERY_MIN_RADIUS_KM ||
    radiusKm > HOME_NEARBY_MAX_RADIUS_KM
  )
    return defaultPlace;
  const center = place.center;
  if (!center) return { center: null, radiusKm };
  if (
    !Number.isFinite(center.latitude) ||
    Math.abs(center.latitude) > 90 ||
    !Number.isFinite(center.longitude) ||
    Math.abs(center.longitude) > 180 ||
    typeof place.label !== 'string' ||
    !place.label.trim()
  )
    return defaultPlace;
  return { center, label: place.label, radiusKm };
}

// The slot key binds each definition to the matching HomeScreen renderer.
function defineWidget<K extends string>(
  slot: K,
  name: string,
  description: string,
  format: 'tile' | 'full',
  sources: ('schedule' | 'pool' | 'agenda' | 'themes' | 'overview' | 'gem' | 'album' | 'social')[] = [],
) {
  return { slot, name, description, format, sources };
}

export const widgetRegistry = {
  intro: defineWidget(
    'intro',
    'Accueil contextuel',
    'Retrouve ta commune et ajuste le rayon de ton accueil.',
    'full',
    [],
  ),
  publications: defineWidget(
    'publications',
    'Quoi de neuf ?',
    'Les contours colorés signalent les sorties à découvrir. Touche une photo pour les parcourir ou maintiens le titre pour déplacer le widget.',
    'full',
    ['social'],
  ),
  activity: defineWidget(
    'activity',
    'Indice d’activité locale',
    'Une jauge te montre à quel point ta zone est animée en fonction des sorties locales.',
    'full',
    ['overview'],
  ),
  now: defineWidget(
    'now',
    'En ce moment',
    'Les sorties en cours dans ta zone, selon leurs horaires.',
    'tile',
    ['schedule'],
  ),
  afternoon: defineWidget(
    'afternoon',
    'Cet après-midi',
    'Les sorties entre midi et 18 h, hors sorties terminées.',
    'tile',
    ['schedule'],
  ),
  tonight: defineWidget('tonight', 'Ce soir', 'Les sorties encore accessibles de 18 h à minuit.', 'tile', [
    'schedule',
  ]),
  tomorrow: defineWidget('tomorrow', 'Demain', 'Les sorties de demain dans ta zone.', 'tile', ['schedule']),
  weekend: defineWidget(
    'weekend',
    'Ce week-end',
    'Les sorties du samedi et du dimanche, hors sorties terminées.',
    'tile',
    ['schedule'],
  ),
  nearby: defineWidget(
    'nearby',
    'Radar local',
    'Parcours les sorties autour de ta zone et ajuste le rayon ou le créneau horaire.',
    'full',
    ['pool', 'themes'],
  ),
  gem: defineWidget(
    'gem',
    'La pépite du jour',
    'Ouvre le cadeau pour découvrir la sortie surprise du jour près de chez toi.',
    'full',
    ['gem'],
  ),
  pulse: defineWidget(
    'pulse',
    'Pouls local',
    'Explore une commune où plusieurs sorties se concentrent.',
    'full',
    ['pool', 'themes'],
  ),
  memories: defineWidget(
    'memories',
    'Moments vécus près de toi',
    'Feuillette les photos et témoignages partagés près de toi.',
    'full',
    ['album'],
  ),
  today: defineWidget(
    'today',
    'Sorties du jour',
    'Les sorties en cours ou à venir aujourd’hui, soirée comprise.',
    'tile',
    ['schedule'],
  ),
  free: defineWidget(
    'free',
    'Gratuit aujourd’hui',
    'Les sorties gratuites en cours ou à venir aujourd’hui.',
    'tile',
    ['schedule'],
  ),
  next: defineWidget(
    'next',
    'Ma prochaine sortie',
    'Retrouve ta prochaine sortie et indique si tu as participé à la dernière. Ta réponse reste privée.',
    'full',
    ['agenda'],
  ),
  weather: defineWidget(
    'weather',
    'Météo locale',
    'Consulte la météo de ta zone. Touche le widget pour voir les prévisions de la journée.',
    'tile',
    [],
  ),
  friends: defineWidget('friends', 'Mes suivis', 'Découvre les sorties qui intéressent tes amis.', 'full', [
    'pool',
    'social',
  ]),
  lumia: defineWidget(
    'lumia',
    'Les idées de Lumia',
    'Découvre les propositions de Lumia et indique celles qui te plaisent.',
    'full',
    [],
  ),
};
export type Widget = keyof typeof widgetRegistry;
export const allWidgets = Object.keys(widgetRegistry) as Widget[];
export const presets = {
  territory: {
    name: 'Le curieux',
    order: ['publications', 'intro', 'now', 'tonight', 'next', 'gem', 'nearby', 'activity', 'pulse', 'memories'],
  },
  explorer: {
    name: 'L’explorateur',
    order: ['intro', 'publications', 'gem', 'nearby', 'pulse', 'lumia', 'memories'],
  },
  spontaneous: {
    name: 'Le spontané',
    order: ['intro', 'now', 'tonight', 'nearby', 'today', 'free', 'publications'],
  },
  planner: {
    name: 'L’organisé',
    order: ['intro', 'next', 'tomorrow', 'weekend', 'weather', 'today', 'nearby'],
  },
  family: {
    name: 'En famille',
    order: ['intro', 'weekend', 'weather', 'free', 'afternoon', 'next', 'nearby'],
  },
  daily: {
    name: 'Mon quotidien',
    order: ['publications', 'intro', 'gem', 'now', 'tonight', 'memories', 'pulse', 'activity', 'nearby'],
  },
} satisfies Record<string, { name: string; order: Widget[] }>;
export type Preset = keyof typeof presets;
export type HomeLayout = {
  version: 2;
  catalogVersion?: number;
  base: Preset;
  custom: boolean;
  order: Widget[];
  updatedAt: number;
};
export function presetLayout(base: Preset = 'territory'): HomeLayout {
  return {
    version: 2,
    catalogVersion: 3,
    base,
    custom: false,
    order: [...presets[base].order],
    updatedAt: 0,
  };
}

export function parseLayout(raw: unknown): HomeLayout | null {
  const old = Array.isArray(raw);
  const data = raw as Partial<HomeLayout> | null;
  if (
    !old &&
    (data?.version !== 2 ||
      !Array.isArray(data.order) ||
      !Number.isSafeInteger(data.updatedAt) ||
      (data.updatedAt ?? -1) < 0)
  )
    return null;
  const input: unknown[] = old ? raw : data!.order!;
  // The old two-tile block can now be configured one tile at a time.
  const merged = input.flatMap((id) =>
    id === 'recent' || id === 'since' ? (input.includes('publications') ? [] : ['publications']) : [id],
  );
  const expanded = merged.flatMap((id) => (id === 'indicators' ? ['now', 'tonight'] : [id]));
  const order = [...new Set(expanded.filter((id): id is Widget => allWidgets.includes(id as Widget)))];
  if ((input.length && !order.length) || (old && !order.length)) return null;
  if (old) {
    // Previously fixed sections and content bundled inside another widget.
    order.unshift('intro');
    if (order.includes('nearby')) order.splice(order.indexOf('nearby') + 1, 0, 'pulse');
    if (order.includes('friends')) order.splice(order.indexOf('friends'), 0, 'memories');
    order.push('lumia');
  }
  // Older dashboards could not opt out of publications. Respect later removals and empty layouts.
  if ((data?.catalogVersion ?? 1) < 2 && order.length && !order.includes('publications')) {
    order.splice(order.indexOf('intro') + 1, 0, 'publications');
  }
  const layout = presetLayout(data?.base && Object.prototype.hasOwnProperty.call(presets, data.base) ? data.base : 'territory');
  if (
    !old &&
    data?.custom === false &&
    (data.catalogVersion ?? 1) < 3 &&
    order[0] === 'intro' &&
    order[1] === 'publications'
  ) {
    order.splice(0, 2, 'publications', 'intro');
  }
  return {
    ...layout,
    order: [...new Set(order)],
    custom: old || data?.custom !== false || order.join() !== layout.order.join(),
    updatedAt: old ? 1 : data!.updatedAt!,
  };
}

export function homeSources(order: Widget[], dated = false) {
  const sources = new Set(order.flatMap((id) => widgetRegistry[id].sources));
  return {
    schedule: sources.has('schedule'),
    pool: !dated && sources.has('pool'),
    overview: sources.has('overview') || (dated && order.includes('nearby')),
    themes: !dated && sources.has('themes'),
    agenda: sources.has('agenda'),
    radar: order.includes('nearby'),
    album: sources.has('album'),
    social: sources.has('social'),
    gem: sources.has('gem'),
  };
}

// Future dates use the scheduled catalogue. Never write this projection back to preferences.
export function explorationWidgets(order: Widget[], dated: boolean): Widget[] {
  if (!dated) return order;
  const scheduled: Widget[] = [];
  for (const id of order) {
    if (id === 'now' || id === 'tonight') {
      if (!order.includes('today') && !scheduled.includes('today')) scheduled.push('today');
      if (!order.includes('free') && !scheduled.includes('free')) scheduled.push('free');
    } else if (id === 'intro' || id === 'activity' || id === 'nearby' || id === 'today' || id === 'free') {
      scheduled.push(id);
    }
  }
  if (!scheduled.some((id) => id !== 'intro')) scheduled.push('nearby');
  return scheduled;
}

export function moveWidget(order: Widget[], from: number, to: number) {
  if (from === to || !order[from] || !order[to]) return order;
  const next = [...order];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function visibleWidgets(order: Widget[], available: (id: Widget) => boolean) {
  return [...new Set(order)].filter(available);
}

type WidgetBox = { x: number; y: number; width: number; height: number };

// Distance to the rectangle keeps tall cards selectable along their whole height.
export function widgetAtPoint(
  visible: Widget[],
  boxes: Partial<Record<Widget, WidgetBox>>,
  x: number,
  y: number,
) {
  let nearest: Widget | undefined;
  let best = Infinity;
  for (const id of visible) {
    const box = boxes[id];
    if (!box || !box.height) continue;
    const dx = Math.max(box.x - x, 0, x - box.x - box.width);
    const dy = Math.max(box.y - y, 0, y - box.y - box.height);
    const distance = dx * dx + dy * dy;
    if (distance < best) {
      nearest = id;
      best = distance;
    }
  }
  return nearest;
}
