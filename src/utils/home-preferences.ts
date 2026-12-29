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
  recent: defineWidget(
    'recent',
    'Nouveautés 24 h',
    'Les événements publiés ces dernières 24 heures, même s’ils ont lieu plus tard.',
    'tile',
    ['schedule'],
  ),
  since: defineWidget(
    'since',
    'Depuis ta visite',
    'Retrouve les nouvelles annonces de ta zone depuis ta dernière visite. Ce widget apparaît quand il y a du nouveau.',
    'full',
    ['overview'],
  ),
  next: defineWidget(
    'next',
    'Ma prochaine sortie',
    'Affiche la prochaine sortie de ton agenda et te donne accès à sa fiche.',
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
    name: 'Mon territoire',
    order: ['intro', 'activity', 'now', 'tonight', 'nearby', 'gem', 'pulse', 'memories'],
  },
  daily: {
    name: 'Mon quotidien',
    order: ['intro', 'gem', 'now', 'tonight', 'memories', 'pulse', 'activity', 'nearby'],
  },
} satisfies Record<string, { name: string; order: Widget[] }>;
export type Preset = keyof typeof presets;
export type HomeLayout = { version: 2; base: Preset; custom: boolean; order: Widget[]; updatedAt: number };
export function presetLayout(base: Preset = 'territory'): HomeLayout {
  return { version: 2, base, custom: false, order: [...presets[base].order], updatedAt: 0 };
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
  const expanded = input.flatMap((id) => (id === 'indicators' ? ['now', 'tonight'] : [id]));
  const order = [...new Set(expanded.filter((id): id is Widget => allWidgets.includes(id as Widget)))];
  if ((input.length && !order.length) || (old && !order.length)) return null;
  if (old) {
    // Previously fixed sections and content bundled inside another widget.
    order.unshift('intro');
    if (order.includes('nearby')) order.splice(order.indexOf('nearby') + 1, 0, 'pulse');
    if (order.includes('friends')) order.splice(order.indexOf('friends'), 0, 'memories');
    order.push('lumia');
  }
  const layout = presetLayout(data?.base === 'daily' ? 'daily' : 'territory');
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
