import { createHash } from 'node:crypto';

export const SEED_ID = 'home-seed-fontoy';
export const EMAIL_DOMAIN = 'moments-locaux.test';
export const FONTOY = { lat: 49.3572, lon: 6.2094, city: 'Fontoy', postal: '57650' };

const NS = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex');

export function seedUuid(name) {
  const hash = createHash('sha1').update(Buffer.concat([NS, Buffer.from(`${SEED_ID}:${name}`)])).digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function distanceKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function offset(origin, distanceKmValue, bearingDeg) {
  const R = 6371;
  const δ = distanceKmValue / R;
  const θ = (bearingDeg * Math.PI) / 180;
  const φ1 = (origin.lat * Math.PI) / 180;
  const λ1 = (origin.lon * Math.PI) / 180;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: (φ2 * 180) / Math.PI, lon: (((λ2 * 180) / Math.PI + 540) % 360) - 180 };
}

const PLACES = [
  { city: 'Fontoy', postal: '57650', lat: 49.3572, lon: 6.2094, street: 'rue de la République' },
  { city: 'Havange', postal: '57650', lat: 49.389, lon: 6.196, street: 'rue Principale' },
  { city: 'Angevillers', postal: '57440', lat: 49.367, lon: 6.148, street: 'rue de l’Église' },
  { city: 'Thionville', postal: '57100', lat: 49.3578, lon: 6.1681, street: 'place du Marché' },
  { city: 'Yutz', postal: '57970', lat: 49.3589, lon: 6.1897, street: 'rue de Paris' },
  { city: 'Terville', postal: '57180', lat: 49.344, lon: 6.135, street: 'rue de la Gare' },
  { city: 'Florange', postal: '57190', lat: 49.321, lon: 6.118, street: 'avenue de Lorraine' },
  { city: 'Hayange', postal: '57700', lat: 49.3297, lon: 6.0622, street: 'rue du Maréchal Foch' },
  { city: 'Knutange', postal: '57240', lat: 49.338, lon: 6.04, street: 'rue de la Forêt' },
  { city: 'Algrange', postal: '57440', lat: 49.359, lon: 6.049, street: 'rue Clemenceau' },
  { city: 'Uckange', postal: '57270', lat: 49.302, lon: 6.156, street: 'rue Nationale' },
  { city: 'Fameck', postal: '57290', lat: 49.299, lon: 6.11, street: 'rue de la Libération' },
  { city: 'Guénange', postal: '57310', lat: 49.298, lon: 6.198, street: 'rue des Jardins' },
  { city: 'Rombas', postal: '57120', lat: 49.25, lon: 6.095, street: 'place de l’Hôtel de Ville' },
  { city: 'Moyeuvre-Grande', postal: '57250', lat: 49.25, lon: 6.036, street: 'rue des Forges' },
  { city: 'Briey', postal: '54150', lat: 49.249, lon: 5.941, street: 'place de la Mairie' },
  { city: 'Jœuf', postal: '54240', lat: 49.23, lon: 6.009, street: 'rue de Franchepré' },
  { city: 'Metz', postal: '57000', lat: 49.1193, lon: 6.1757, street: 'place Saint-Louis' },
  { city: 'Amnéville', postal: '57360', lat: 49.260, lon: 6.142, street: 'avenue de l’Europe' },
  { city: 'Sierck-les-Bains', postal: '57480', lat: 49.442, lon: 6.358, street: 'rue de l’Horloge' },
  { city: 'Audun-le-Tiche', postal: '57390', lat: 49.473, lon: 5.957, street: 'rue de l’Alzette' },
  { city: 'Esch-sur-Alzette', postal: '4000', lat: 49.495, lon: 5.981, street: 'rue de l’Alzette' },
  { city: 'Luxembourg', postal: '1111', lat: 49.6116, lon: 6.1319, street: 'place d’Armes' },
  { city: 'Longwy', postal: '54400', lat: 49.5197, lon: 5.7606, street: 'place Leclerc' },
  { city: 'Bouzonville', postal: '57320', lat: 49.292, lon: 6.535, street: 'rue de la Nied' },
  { city: 'Saint-Avold', postal: '57500', lat: 49.104, lon: 6.708, street: 'rue Hirschauer' },
  { city: 'Forbach', postal: '57600', lat: 49.073, lon: 6.9, street: 'rue Nationale' },
  { city: 'Sarreguemines', postal: '57200', lat: 49.11, lon: 7.068, street: 'rue de la Blies' },
  { city: 'Verdun', postal: '55100', lat: 49.159, lon: 5.384, street: 'rue Mazel' },
  { city: 'Nancy', postal: '54000', lat: 48.6921, lon: 6.1844, street: 'place Stanislas' },
  { city: 'Charleville-Mézières', postal: '08000', lat: 49.773, lon: 4.72, street: 'place Ducale' },
  { city: 'Épinal', postal: '88000', lat: 48.175, lon: 6.451, street: 'rue des États-Unis' },
  { city: 'Strasbourg', postal: '67000', lat: 48.5734, lon: 7.7521, street: 'place Kléber' },
  { city: 'Reims', postal: '51100', lat: 49.258, lon: 4.031, street: 'place Drouet-d’Erlon' },
  { city: 'Colmar', postal: '68000', lat: 48.079, lon: 7.358, street: 'rue des Marchands' },
];

const THEMES = [
  { hint: 'marche', title: 'Marché de Noël artisanal', venue: 'Halle du marché', image: 'market' },
  { hint: 'musique', title: 'Concert acoustique', venue: 'Salle des fêtes', image: 'music' },
  { hint: 'atelier', title: 'Atelier de céramique', venue: 'Atelier communal', image: 'craft' },
  { hint: 'nature', title: 'Randonnée découverte', venue: 'Départ du sentier', image: 'forest' },
  { hint: 'marche', title: 'Marché de producteurs', venue: 'Place du village', image: 'market' },
  { hint: 'famille', title: 'Spectacle pour enfants', venue: 'Centre culturel', image: 'family' },
  { hint: 'jeux', title: 'Soirée jeux de société', venue: 'Café associatif', image: 'games' },
  { hint: 'photo', title: 'Exposition photographique', venue: 'Galerie municipale', image: 'photo' },
  { hint: 'brocante', title: 'Brocante associative', venue: 'Salle polyvalente', image: 'brocante' },
  { hint: 'cuisine', title: 'Atelier cuisine en famille', venue: 'Foyer rural', image: 'food' },
  { hint: 'sport', title: 'Tournoi sportif amateur', venue: 'Gymnase', image: 'sport' },
  { hint: 'patrimoine', title: 'Visite du patrimoine', venue: 'Office de tourisme', image: 'heritage' },
  { hint: 'musique', title: 'Festival de musique', venue: 'Parvis de l’église', image: 'music' },
  { hint: 'atelier', title: 'Initiation à la poterie', venue: 'Maison des associations', image: 'craft' },
  { hint: 'gastronomie', title: 'Dégustation de produits régionaux', venue: 'Cave coopérative', image: 'food' },
];

const photo = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

export const IMAGES = {
  market: [photo('photo-1512389142860-9c449e58a543'), photo('photo-1488459716781-31db52582fe9')],
  music: [photo('photo-1514525253161-7a46d19cd819'), photo('photo-1516035069371-29a1b244cc32')],
  craft: [photo('photo-1565193566173-7a0ee3dbe261'), photo('photo-1493106641515-6b5631de4bb9')],
  forest: [photo('photo-1448375240586-882707db888b'), photo('photo-1511497584788-876760111969')],
  family: [photo('photo-1503454537195-1dcabb73ffb9'), photo('photo-1472162072942-cd5147eb3902')],
  games: [photo('photo-1610890716171-6b1bb98ffd09'), photo('photo-1632501641765-e568d28b0015')],
  photo: [photo('photo-1495121553079-4c61bcce1894'), photo('photo-1516035069371-29a1b244cc32')],
  brocante: [photo('photo-1555529669-e69e7aa0ba9a'), photo('photo-1488459716781-31db52582fe9')],
  food: [photo('photo-1556910103-1c02745aae4d'), photo('photo-1510812431401-41d2bd2722f3')],
  sport: [photo('photo-1448375240586-882707db888b'), photo('photo-1511497584788-876760111969')],
  heritage: [photo('photo-1471623432079-b009d30b6729'), photo('photo-1467269204594-9661b134dd2b')],
};

const NAMES = [
  ['Léa', 'Morel'], ['Hugo', 'Keller'], ['Camille', 'Weber'], ['Nathan', 'Schneider'], ['Inès', 'Martin'],
  ['Louis', 'Bernard'], ['Chloé', 'Petit'], ['Adam', 'Robert'], ['Manon', 'Richard'], ['Ethan', 'Durand'],
  ['Jade', 'Leroy'], ['Tom', 'Moreau'], ['Lina', 'Simon'], ['Noah', 'Laurent'], ['Emma', 'Lefebvre'],
  ['Gabriel', 'Michel'], ['Louise', 'Garcia'], ['Raphaël', 'David'], ['Alice', 'Bertrand'], ['Paul', 'Roux'],
  ['Juliette', 'Vincent'], ['Arthur', 'Fournier'], ['Rose', 'Girard'], ['Maël', 'Bonnet'], ['Agathe', 'Dupont'],
  ['Sacha', 'Lambert'], ['Margot', 'Fontaine'], ['Théo', 'Rousseau'], ['Clara', 'Blanc'], ['Eliott', 'Guerin'],
  ['Anna', 'Muller'], ['Jonas', 'Faure'], ['Nina', 'Andre'], ['Bastien', 'Mercier'], ['Zoé', 'Bourgeois'],
  ['Malo', 'Henry'], ['Sarah', 'Nicolas'], ['Axel', 'Robin'], ['Louna', 'Clement'], ['Noé', 'Picard'],
];

const BIOS = [
  'J’aime les sorties courtes après le travail, surtout quand on peut rentrer à pied.',
  'Bénévole le week-end, curieux de ce qui se passe dans la vallée.',
  'Je sors surtout pour la musique et les marchés.',
  'Parent de deux enfants, toujours partant pour un atelier.',
  'Nouveau dans le coin, je découvre encore les salles.',
];

function bucketOf(km) {
  if (km <= 5) return '0-5';
  if (km <= 20) return '5-20';
  if (km <= 40) return '20-40';
  if (km <= 80) return '40-80';
  return '80+';
}

function parisDate(now, dayOffset, hour, minute) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const pick = (type) => Number(parts.find((part) => part.type === type).value);
  const utcGuess = Date.UTC(pick('year'), pick('month') - 1, pick('day'), hour - 1, minute);
  const target = utcGuess + dayOffset * 86_400_000;
  const probe = new Date(target);
  const parisHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(probe));
  return new Date(target + (hour - parisHour) * 3_600_000);
}

function fillBuckets(rand) {
  const quotas = { '0-5': 25, '5-20': 60, '20-40': 60, '40-80': 55, '80+': 20 };
  const byBucket = { '0-5': [], '5-20': [], '20-40': [], '40-80': [], '80+': [] };
  PLACES.forEach((place) => {
    const km = distanceKm(FONTOY, place);
    byBucket[bucketOf(km)].push({ ...place, km });
  });
  const boundaries = [4.9, 5.1, 19.8, 20.2, 39.7, 40.3, 79.4, 80.6];
  const points = [];
  boundaries.forEach((km, index) => {
    const spot = offset(FONTOY, km, 40 + index * 18);
    const nearest = PLACES.slice().sort((a, b) => distanceKm(spot, a) - distanceKm(spot, b))[0];
    const actual = distanceKm(FONTOY, spot);
    points.push({ ...nearest, lat: spot.lat, lon: spot.lon, km: actual, boundary: true, street: 'lieu-dit de la limite' });
    quotas[bucketOf(actual)] -= 1;
  });
  for (const [bucket, count] of Object.entries(quotas)) {
    const pool = byBucket[bucket];
    if (!pool.length) throw new Error(`Aucune commune dans le rayon ${bucket}`);
    for (let i = 0; i < count; i += 1) {
      const base = pool[i % pool.length];
      let spot = base;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const jitter = offset(base, 0.15 + rand() * 0.45, rand() * 360);
        if (bucketOf(distanceKm(FONTOY, jitter)) === bucket) {
          spot = { ...base, lat: jitter.lat, lon: jitter.lon, km: distanceKm(FONTOY, jitter) };
          break;
        }
      }
      points.push({ ...spot, boundary: false });
    }
  }
  if (points.length !== 220) throw new Error(`Répartition géographique ${points.length}`);
  return points;
}

const TIME_KINDS = [
  ...Array(60).fill('ended'),
  ...Array(15).fill('live'),
  ...Array(25).fill('today'),
  ...Array(20).fill('tomorrow'),
  ...Array(50).fill('week'),
  ...Array(35).fill('month'),
  ...Array(15).fill('later'),
];

function schedule(kind, index, now, rand) {
  if (kind === 'ended') {
    const start = parisDate(now, -(1 + (index % 18)), 10 + (index % 6), 0);
    const end = new Date(start.getTime() + (3 + (index % 5)) * 3_600_000);
    return { starts: start, ends: end };
  }
  if (kind === 'live') {
    const start = new Date(now.getTime() - (20 + (index % 70)) * 60_000);
    return { starts: start, ends: new Date(now.getTime() + (90 + (index % 80)) * 60_000) };
  }
  if (kind === 'today') {
    const start = parisDate(now, 0, 18 + (index % 4), (index * 10) % 50);
    if (start.getTime() < now.getTime() + 30 * 60_000) start.setTime(now.getTime() + (40 + index % 20) * 60_000);
    return { starts: start, ends: new Date(start.getTime() + 2 * 3_600_000) };
  }
  if (kind === 'tomorrow') {
    const start = parisDate(now, 1, 11 + (index % 8), 0);
    return { starts: start, ends: new Date(start.getTime() + 3 * 3_600_000) };
  }
  if (kind === 'week') {
    const start = parisDate(now, 2 + (index % 6), 15, 0);
    return { starts: start, ends: new Date(start.getTime() + 3 * 3_600_000) };
  }
  if (kind === 'month') {
    const start = parisDate(now, 8 + (index % 22), 14, 30);
    return { starts: start, ends: new Date(start.getTime() + 4 * 3_600_000) };
  }
  const start = parisDate(now, 31 + (index % 18), 16, 0);
  return { starts: start, ends: new Date(start.getTime() + 3 * 3_600_000), rand };
}

export function buildPlan(now = new Date()) {
  const rand = mulberry32(20261217);
  const points = fillBuckets(rand);
  const nearIdx = points.map((_, index) => index).filter((index) => points[index].km <= 20);
  const farIdx = points.map((_, index) => index).filter((index) => points[index].km > 20);
  const remaining = TIME_KINDS.slice();
  const take = (kind, count) => {
    const picked = [];
    for (let index = 0; index < remaining.length && picked.length < count; index += 1) {
      if (remaining[index] === kind) {
        picked.push(kind);
        remaining[index] = null;
      }
    }
    return picked;
  };
  const endedNear = Math.min(40, Math.max(0, nearIdx.length - 45));
  const nearKinds = [
    ...take('ended', endedNear),
    ...take('live', 15),
    ...take('today', 18),
    ...take('tomorrow', Math.min(12, nearIdx.length - endedNear - 33)),
  ];
  const rest = remaining.filter(Boolean);
  const kinds = Array(points.length);
  nearIdx.forEach((index, position) => {
    kinds[index] = position < nearKinds.length ? nearKinds[position] : rest.pop();
  });
  farIdx.forEach((index) => {
    kinds[index] = rest.pop();
  });
  if (kinds.some((kind) => !kind) || rest.length) throw new Error('Répartition temporelle incomplète');

  const users = NAMES.map(([first, last], index) => {
    const tier = index < 5 ? 'very' : index < 15 ? 'regular' : index < 30 ? 'occasional' : 'spectator';
    const place = PLACES[index % 12];
    const slug = `${first}.${last}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return {
      id: seedUuid(`user:${index}`),
      email: `home-seed+${slug}@${EMAIL_DOMAIN}`,
      slug,
      name: `${first} ${last}`,
      first,
      city: place.city,
      bio: BIOS[index % BIOS.length],
      tier,
      createdAt: new Date(now.getTime() - (20 + index * 17) * 86_400_000).toISOString(),
      primary: index === 0,
    };
  });

  const recentHours = [0.03, 0.25, 1, 3, 8, 20, 6, 12, 2, 5, 0.5, 4, 7, 10, 14, 16, 18, 22, 1.5, 9];
  const recentOrder = new Map(nearIdx.slice(0, 20).map((index, position) => [index, position]));
  const events = points.map((point, index) => {
    const theme = THEMES[index % THEMES.length];
    const kind = kinds[index];
    const when = schedule(kind, index, now, rand);
    const free = rand() < 0.6;
    const number = 2 + (index % 40);
    const publishedAt = recentOrder.has(index)
      ? new Date(now.getTime() - recentHours[recentOrder.get(index)] * 3_600_000)
      : new Date(Math.min(now.getTime() - (48 + (index % 100) * 12) * 3_600_000, when.starts.getTime() - 86_400_000));
    return {
      id: seedUuid(`event:${index}`),
      creator: index % 15,
      title: `${theme.title} à ${point.city}`,
      description: `${theme.title} à ${point.city}, ${theme.venue.toLowerCase()}. Une sortie pensée pour les habitants du coin, avec un accueil simple et des horaires tenus. ${free ? 'L’entrée est libre.' : 'Le tarif sert à couvrir la salle et les bénévoles.'} Venez comme vous êtes, le lieu reste ouvert le temps annoncé.`,
      hint: index % 17 === 0 ? 'insolite' : theme.hint,
      tags: index % 17 === 0 ? ['insolite-ephemere'] : [],
      venue: theme.venue,
      address: `${number} ${point.street}`,
      city: point.city,
      postal: point.postal,
      lat: point.lat,
      lon: point.lon,
      km: point.km,
      boundary: point.boundary,
      kind,
      starts: when.starts.toISOString(),
      ends: when.ends.toISOString(),
      free,
      price: free ? null : 6 + (index % 5) * 3,
      image: theme.image,
      publishedAt: publishedAt.toISOString(),
      createdAt: new Date(publishedAt.getTime() - 3 * 86_400_000).toISOString(),
      status: 'published',
      visibility: 'public',
    };
  });

  const hidden = [
    ['private', 'prive', 'published'],
    ['pending', 'public', 'pending'],
    ['refused', 'public', 'refused'],
    ['archived', 'public', 'archived'],
    ['draft', 'public', 'draft'],
  ].map(([key, visibility, status], index) => ({
    id: seedUuid(`hidden:${key}`),
    creator: 1,
    title: `Sortie de contrôle ${key} à Fontoy`,
    description: 'Événement fictif destiné à vérifier qu’il reste hors des surfaces publiques.',
    hint: 'controle',
    tags: [],
    venue: 'Salle de contrôle',
    address: '1 rue de la République',
    city: 'Fontoy',
    postal: '57650',
    lat: FONTOY.lat,
    lon: FONTOY.lon,
    km: 0,
    boundary: false,
    kind: 'hidden',
    starts: parisDate(now, 3, 18, 0).toISOString(),
    ends: parisDate(now, 3, 21, 0).toISOString(),
    free: true,
    price: null,
    image: 'heritage',
    publishedAt: status === 'published' ? new Date(now.getTime() - 86_400_000).toISOString() : null,
    createdAt: new Date(now.getTime() - 5 * 86_400_000).toISOString(),
    status,
    visibility,
    hidden: true,
    hiddenKey: key,
    index,
  }));

  const publicEvents = events.filter((event) => event.status === 'published' && event.visibility === 'public');
  const within20 = publicEvents.filter((event) => event.km <= 20);
  const finished = within20.filter((event) => event.kind === 'ended');
  const hosts = finished.length ? finished : within20;

  const photos = Array.from({ length: 55 }, (_, index) => {
    const event = hosts[index % hosts.length];
    const author = 1 + (index % 20);
    return {
      id: seedUuid(`photo:${index}`),
      eventId: event.id,
      author,
      caption: index % 4 === 0 ? '' : `Quelques images de ${event.title.toLowerCase()}.`,
      image: event.image,
      publishedAt: new Date(Math.min(new Date(event.ends).getTime() + (index % 10) * 3_600_000, now.getTime() - 60_000)).toISOString(),
    };
  });

  const storyLines = [
    'Première fois qu’on participait avec les enfants, ils ont adoré ! On reviendra l’année prochaine.',
    'Une super découverte à dix minutes de chez moi. Merci aux bénévoles pour l’accueil !',
    'On devait rester une heure, on a finalement passé tout l’après-midi sur place.',
    'Court et chaleureux.',
    'Le lieu était simple à trouver, l’ambiance restait familiale et personne ne se pressait. On a parlé avec des voisins qu’on ne croisait plus depuis des mois, et c’est ça qui nous a donné envie de revenir.',
  ];
  const stories = Array.from({ length: 35 }, (_, index) => {
    const event = hosts[index % hosts.length];
    const created = new Date(new Date(event.ends).getTime() - 30 * 60_000);
    return {
      id: seedUuid(`story:${index}`),
      eventId: event.id,
      author: 2 + (index % 18),
      message: storyLines[index % storyLines.length],
      createdAt: created.toISOString(),
      isMemory: true,
    };
  });
  stories.push({
    id: seedUuid('story:blocked'),
    eventId: hosts[0].id,
    author: 38,
    message: 'Un témoignage qui doit disparaître pour la personne qui a bloqué cet auteur.',
    createdAt: new Date(new Date(hosts[0].ends).getTime() - 20 * 60_000).toISOString(),
    isMemory: true,
  });

  const reviews = Array.from({ length: 30 }, (_, index) => {
    const event = finished[index % finished.length];
    const rating = index % 11 === 0 ? 2 : index % 7 === 0 ? 3 : index % 3 === 0 ? 5 : 4;
    return {
      id: seedUuid(`review:${index}`),
      eventId: event.id,
      author: 3 + (index % 25),
      message: rating >= 4
        ? 'Belle organisation, on est repartis contents.'
        : 'L’idée est bonne, l’accueil pourrait être un peu plus clair à l’entrée.',
      rating,
      createdAt: new Date(new Date(event.ends).getTime() + 2 * 3_600_000).toISOString(),
    };
  });

  const questions = [
    'Est-ce accessible en poussette ?',
    'Il faut réserver ?',
    'Quelqu’un sait où se garer ?',
    'On se retrouve à quelle heure ?',
  ];
  const upcoming = publicEvents.filter((event) => event.kind === 'today' || event.kind === 'tomorrow' || event.kind === 'week');
  const chatter = Array.from({ length: 250 }, (_, index) => ({
    id: seedUuid(`chat:${index}`),
    eventId: upcoming[index % upcoming.length].id,
    author: index % 40,
    message: questions[index % questions.length],
    createdAt: new Date(now.getTime() - (index % 72) * 3_600_000).toISOString(),
  }));

  const replies = Array.from({ length: 150 }, (_, index) => {
    const parent = index < 40 ? stories[index % stories.length] : chatter[index % chatter.length];
    return {
      id: seedUuid(`reply:${index}`),
      eventId: parent.eventId,
      parentId: parent.id,
      author: (parent.author + 3) % 40,
      message: index % 2 === 0 ? 'Oui, on s’est posé la même question.' : 'Je confirme, c’était bien indiqué sur place.',
      createdAt: new Date(new Date(parent.createdAt).getTime() + 20 * 60_000).toISOString(),
    };
  });

  const reactions = [];
  photos.forEach((photo, index) => {
    const count = index < 10 ? 30 : index < 30 ? 8 : 2;
    for (let n = 0; n < count && reactions.length < 400; n += 1) {
      const user = (index + n * 3) % 40;
      if (user === photo.author) continue;
      reactions.push({
        postId: photo.id,
        user,
        reaction: ['love', 'applause', 'fire'][(index + n) % 3],
      });
    }
  });

  const follows = [];
  const follow = (from, to) => {
    if (from !== to) follows.push({ follower: from, following: to });
  };
  for (let friend = 1; friend <= 8; friend += 1) {
    follow(0, friend);
    follow(friend, 0);
  }
  for (let fan = 9; fan <= 12; fan += 1) follow(fan, 0);
  for (let i = 0; follows.length < 80; i += 1) follow(i % 20, (i * 5 + 2) % 30);
  const uniqueFollows = [...new Map(follows.map((row) => [`${row.follower}:${row.following}`, row])).values()].slice(0, 80);

  const likes = [];
  users.forEach((user, userIndex) => {
    const count = user.tier === 'very' ? 28 : user.tier === 'regular' ? 16 : user.tier === 'occasional' ? 6 : 2;
    for (let n = 0; n < count; n += 1) {
      likes.push({ user: userIndex, eventId: publicEvents[(userIndex * 7 + n * 3) % publicEvents.length].id });
    }
  });
  const uniqueLikes = [...new Map(likes.map((row) => [`${row.user}:${row.eventId}`, row])).values()];

  const interestEvent = within20.find((event) => event.kind === 'tomorrow') || within20.find((event) => event.kind === 'today');
  const interests = Array.from({ length: 12 }, (_, index) => ({ user: index + 1, eventId: interestEvent.id }));

  const agenda = [
    within20.find((event) => event.kind === 'today'),
    within20.find((event) => event.kind === 'tomorrow'),
    publicEvents.find((event) => event.kind === 'month'),
    finished[0],
    hidden.find((event) => event.hiddenKey === 'archived'),
  ].filter(Boolean);

  const mentionComments = uniqueFollows.filter((row) => row.follower === 0).slice(0, 8).map((row, index) => {
    const friend = users[row.following];
    const message = `Salut @${friend.name}, tu viens avec nous ?`;
    return {
      id: seedUuid(`mention:${index}`),
      eventId: upcoming[index % upcoming.length].id,
      author: 0,
      message,
      createdAt: new Date(now.getTime() - index * 3_600_000).toISOString(),
      mentions: [{ id: friend.id, name: friend.name, start: message.indexOf('@') }],
    };
  });

  return {
    now: now.toISOString(),
    users,
    events: [...events, ...hidden],
    publicEvents,
    photos,
    stories,
    reviews,
    chatter,
    replies,
    reactions,
    follows: uniqueFollows,
    likes: uniqueLikes,
    interests,
    agenda,
    mentionComments,
    block: { blocker: 0, blocked: 38 },
    counts: {
      users: users.length,
      publicEvents: publicEvents.length,
      hidden: hidden.length,
      photos: photos.length,
      stories: stories.length,
      reviews: reviews.length,
      chatter: chatter.length,
      replies: replies.length,
      reactions: reactions.length,
      follows: uniqueFollows.length,
      likes: uniqueLikes.length,
      interests: interests.length,
      mentions: mentionComments.length,
    },
  };
}
