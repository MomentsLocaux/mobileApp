import { DISCOVERY_DEFAULT_RADIUS_KM, DISCOVERY_MIN_RADIUS_KM, HOME_NEARBY_MAX_RADIUS_KM } from '../constants/filters';

type HomePlace = { center: { latitude: number; longitude: number } | null; label?: string; radiusKm: number };
export const defaultPlace: HomePlace = { center: null, radiusKm: DISCOVERY_DEFAULT_RADIUS_KM };

export function parseHomePlace(raw: unknown): HomePlace {
  const place = raw as Partial<HomePlace> | null;
  const radiusKm = place?.radiusKm;
  if (!place || typeof radiusKm !== 'number' || !Number.isFinite(radiusKm) ||
      radiusKm < DISCOVERY_MIN_RADIUS_KM || radiusKm > HOME_NEARBY_MAX_RADIUS_KM)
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

export const widgetNames = {
  today: 'Sorties du jour',
  free: 'Gratuites',
  since: 'Depuis ta visite',
  next: 'Ma prochaine sortie',
  gem: 'La pépite du jour',
  recent: 'Nouveautés 24 h',
  nearby: 'Autour de moi',
  weather: 'Météo locale',
  activity: 'Ça bouge ici',
  friends: 'Mes suivis',
};
export type Widget = keyof typeof widgetNames;
export const widgetDescriptions: Record<Widget, string> = {
  today: 'Compte les sorties prévues aujourd’hui dans ta zone. Touche le nombre pour les retrouver dans la recherche.',
  free: 'Retrouve les sorties du jour annoncées comme gratuites dans ta zone.',
  recent: 'Découvre les événements publiés ces dernières 24 heures, même s’ils ont lieu plus tard.',
  since: 'Retrouve les nouvelles annonces de ta zone depuis ta dernière visite. Ce widget apparaît quand il y a du nouveau.',
  next: 'Affiche la prochaine sortie de ton agenda et te donne accès à sa fiche.',
  gem: 'Ouvre le cadeau pour découvrir la sortie surprise du jour près de chez toi.',
  nearby: 'Parcours les sorties autour de ta zone et ajuste le rayon ou le créneau horaire.',
  weather: 'Consulte la météo de ta zone. Touche le widget pour voir les prévisions de la journée.',
  activity: 'Une jauge te montre à quel point ta zone est animée en fonction des sorties locales.',
  friends: 'Découvre les moments partagés par la communauté et les sorties qui intéressent tes amis.',
};

export const allWidgets = Object.keys(widgetNames) as Widget[];
export const defaultWidgets: Widget[] = ['today', 'free', 'since', 'next', 'gem'];
export const maxWidgets = 8;

export function parseWidgets(raw: unknown): Widget[] {
  if (!Array.isArray(raw)) return defaultWidgets;
  const ids = [...new Set(raw.filter((id): id is Widget => allWidgets.includes(id)))];
  return ids.length ? ids.slice(0, maxWidgets) : defaultWidgets;
}

export function moveWidget(order: Widget[], from: number, to: number) {
  if (from === to || !order[from] || !order[to]) return order;
  const next = [...order];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function visibleWidgets(order: Widget[], available: (id: Widget) => boolean) {
  const fallbacks: Partial<Record<Widget, Widget>> = { since: 'recent', next: 'nearby' };
  const visible = new Set<Widget>();
  for (const id of order) {
    const candidate = available(id) ? id : fallbacks[id];
    if (candidate && available(candidate)) visible.add(candidate);
  }
  if (visible.has('since')) visible.delete('recent');
  if (!visible.size && available('nearby')) visible.add('nearby');
  return [...visible];
}
