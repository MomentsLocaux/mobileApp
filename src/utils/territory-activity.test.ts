import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTerritoryGreeting,
  freezeVisitThreshold,
  nearestTerritoryRadius,
  nextTerritoryRadius,
  resolveTerritoryContext,
  scoreTerritoryActivity,
  snapTerritoryCenter,
  territoryActivityLegend,
  territoryCellKey,
  territoryZoneLabel,
} from './territory-activity';

test('the index matches the validated examples at 20 km', () => {
  const village = scoreTerritoryActivity({
    windowCount: 2,
    categoryCount: 2,
    temporality: 25,
    proximity: 0,
    catalog14d: 4,
    radiusKm: 20,
  });
  assert.equal(village.reliability, 'ok');
  assert.equal(village.factors.volume, 34);
  assert.equal(village.factors.diversity, 33);
  assert.equal(village.index, 27);

  const town = scoreTerritoryActivity({
    windowCount: 8,
    categoryCount: 5,
    temporality: 55,
    proximity: 50,
    catalog14d: 12,
    radiusKm: 20,
  });
  assert.equal(town.factors.volume, 67);
  assert.equal(town.factors.diversity, 83);
  assert.equal(town.index, 66);

  const city = scoreTerritoryActivity({
    windowCount: 40,
    categoryCount: 8,
    temporality: 80,
    proximity: 70,
    catalog14d: 40,
    radiusKm: 20,
  });
  assert.equal(city.factors.volume, 100);
  assert.equal(city.factors.diversity, 100);
  assert.equal(city.index, 92);
});

test('a thin catalog does not produce a score', () => {
  const score = scoreTerritoryActivity({
    windowCount: 1,
    categoryCount: 1,
    temporality: 100,
    proximity: 100,
    catalog14d: 1,
    radiusKm: 20,
  });
  assert.equal(score.reliability, 'insufficient');
  assert.equal(score.index, null);
});

test('legends stay non-judgemental', () => {
  assert.equal(territoryActivityLegend(27), 'Une journée tranquille');
  assert.equal(territoryActivityLegend(59), 'De belles découvertes à faire');
  assert.equal(territoryActivityLegend(66), 'Une journée animée');
  assert.equal(territoryActivityLegend(92), 'Un territoire en effervescence');
});

test('a small gps move stays in the same cell and a manual place wins', () => {
  const left = snapTerritoryCenter({ latitude: 45.751, longitude: 4.832 });
  const right = snapTerritoryCenter({ latitude: 45.769, longitude: 4.832 });
  assert.deepEqual(left, right);
  assert.equal(territoryCellKey(left), territoryCellKey(right));

  const resolved = resolveTerritoryContext({
    manual: { latitude: 48.85, longitude: 2.35 },
    gps: { latitude: 45.76, longitude: 4.84 },
    residence: { latitude: 43.3, longitude: 5.37 },
    radiusKm: 20,
  });
  assert.equal(resolved.source, 'manual');
  assert.equal(resolved.center?.latitude, 48.85);
  assert.equal(nearestTerritoryRadius(22), 20);
  assert.equal(nextTerritoryRadius(20), 40);
  assert.equal(nextTerritoryRadius(80), null);
});

test('Home uses the selected place, GPS town, residence, then asks for a place', () => {
  const manual = { latitude: 48.8566, longitude: 2.3522 };
  const gps = { latitude: 49.35, longitude: 6.0 };
  const residence = { latitude: 49.36, longitude: 6.16 };
  const resolve = (choices: Parameters<typeof resolveTerritoryContext>[0]) => {
    const { center, source } = resolveTerritoryContext(choices);
    return { center, label: territoryZoneLabel(source, 'Paris', 'Fontoy', 'Thionville') };
  };
  assert.deepEqual(resolve({ manual, gps, residence }), { center: manual, label: 'Paris' });
  assert.deepEqual(resolve({ manual: null, gps, residence }), { center: gps, label: 'Fontoy' });
  assert.deepEqual(resolve({ manual: null, gps: null, residence }), { center: residence, label: 'Thionville' });
  assert.deepEqual(resolve({ manual: null, gps: null, residence: null }), { center: null, label: 'Choisir un lieu' });
});

test('an unresolved GPS town never borrows a search or residence label', () => {
  assert.equal(territoryZoneLabel('gps', 'Thionville', null, 'Fontoy'), 'Autour de toi');
  assert.equal(territoryZoneLabel('gps', 'Thionville', ' Fontoy ', 'Fontoy'), 'Fontoy');
});

test('the visit banner keeps the threshold captured for the session', () => {
  const session = new Map<string, string | null>();
  const key = 'user:45.76:4.84:20';
  assert.equal(freezeVisitThreshold(session, key, null), null);
  assert.equal(freezeVisitThreshold(session, key, '2026-12-15T10:00:00.000Z'), null);
  assert.equal(
    freezeVisitThreshold(session, 'user:48.86:2.35:20', '2026-12-14T08:00:00.000Z'),
    '2026-12-14T08:00:00.000Z',
  );
});

test('the greeting follows the local hour and the weekend', () => {
  assert.equal(buildTerritoryGreeting('Romain', new Date(2026, 11, 15, 9, 0)), 'Bonjour Romain !');
  assert.equal(
    buildTerritoryGreeting('Romain', new Date(2026, 11, 15, 15, 30)),
    'Une envie de sortir cet après-midi ?',
  );
  assert.equal(
    buildTerritoryGreeting('Romain', new Date(2026, 11, 15, 19, 0)),
    'Et si tu sortais ce soir ?',
  );
  assert.equal(
    buildTerritoryGreeting('Romain', new Date(2026, 11, 18, 18, 0)),
    'Ton week-end commence ici',
  );
});
