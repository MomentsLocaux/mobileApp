import { selectedEvents, useTerritoryPinStore } from '../store/territoryPinStore';
import type { EventWithCreator } from '../types/database';
import { scheduleIds } from './home-schedule';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  allWidgets,
  defaultPlace,
  homeSources,
  explorationWidgets,
  parseLayout,
  presetLayout,
  presets,
  widgetRegistry,
  moveWidget,
  widgetAtPoint,
  parseHomePlace,
  visibleWidgets,
} from './home-preferences';
import { useDiscoveryFiltersStore } from '../store/discoveryFiltersStore';

describe('personal dashboard', () => {
  it('keeps the personalized order live and projects future widgets without changing preferences', () => {
    const order = ['gem', 'free', 'nearby', 'now', 'tonight', 'activity', 'intro'] as const;
    const configured = [...order];
    assert.deepEqual(explorationWidgets(configured, false), order);
    assert.deepEqual(explorationWidgets(configured, true), ['free', 'nearby', 'today', 'activity', 'intro']);
    assert.deepEqual(configured, order);
  });
  it('shows scheduled outings even when all configured widgets are live only', () => {
    const order = explorationWidgets(['gem', 'pulse'], true);
    assert.deepEqual(order, ['nearby']);
    const sources = homeSources(order, true);
    assert.ok(sources.overview && sources.radar);
    assert.ok(!sources.pool && !sources.themes);
  });
  it('keeps Fontoy across searches, repeated widget visits and restoring Strasbourg', () => {
    const home = { center: { latitude: 49.36, longitude: 6 }, label: 'Fontoy', radiusKm: 20 };
    const store = useDiscoveryFiltersStore.getState();
    store.reset();
    store.setPlace({ center: { latitude: 48.58, longitude: 7.75 }, label: 'Strasbourg', radiusKm: 10 });
    store.setContent({ query: 'concert' });
    store.setSort('map', 'date', 'asc');
    store.commitSearch();
    const before = useDiscoveryFiltersStore.getState();
    for (const preset of ['today', 'tomorrow'] as const) {
      store.applySearchCriteria(
        {
          place: parseHomePlace(JSON.parse(JSON.stringify(home))),
          when: { preset },
          content: { ...before.content, query: '' },
        },
        { fromHome: true },
      );
      assert.equal(useDiscoveryFiltersStore.getState().place.label, 'Fontoy');
    }
    store.setSort('map', 'popularity', 'desc');
    store.restoreSearch();
    const restored = useDiscoveryFiltersStore.getState();
    assert.deepEqual(restored.place, before.place);
    assert.deepEqual(restored.sort, before.sort);
    assert.deepEqual(restored.content, before.content);
    assert.deepEqual(restored.when, before.when);
    assert.equal(restored.previousSearch, null);
    assert.equal(restored.searchApplied, true);
    assert.ok(restored.searchRevision > before.searchRevision);
  });

  it('keeps automatic location automatic and rejects invalid stored coordinates', () => {
    assert.deepEqual(parseHomePlace({ center: null, radiusKm: 20, label: 'Paris' }), {
      center: null,
      radiusKm: 20,
    });
    assert.equal(
      parseHomePlace({ center: { latitude: 91, longitude: 0 }, radiusKm: 20, label: 'Paris' }),
      defaultPlace,
    );
  });

  it('splits the old pair in place and drops the retired widget', () => {
    const old = { ...presetLayout(), order: ['intro', 'indicators', 'challenges', 'nearby', 'tonight'] };
    assert.deepEqual(parseLayout(old)?.order, ['intro', 'now', 'tonight', 'nearby']);
  });
  it('restores publications once without undoing a later removal or resetting custom order', () => {
    const old = {
      version: 2,
      base: 'daily',
      custom: true,
      order: ['weather', 'intro', 'nearby'],
      updatedAt: 42,
    };
    const restored = parseLayout(old)!;
    assert.deepEqual(restored.order, ['weather', 'intro', 'publications', 'nearby']);
    assert.equal(restored.updatedAt, 42);
    assert.deepEqual(parseLayout(restored), restored);
    assert.deepEqual(parseLayout({ ...restored, order: old.order })?.order, old.order);
    assert.deepEqual(parseLayout({ ...old, order: [] })?.order, []);
    assert.deepEqual(parseLayout({ ...old, order: ['activity'] })?.order, ['publications', 'activity']);
  });
  it('loads publications independently of radar and hides them for a future visit', () => {
    const sources = homeSources(['publications']);
    assert.ok(!sources.overview && sources.social && !sources.pool && !sources.radar);
    assert.deepEqual(explorationWidgets(['publications', 'today'], true), ['today']);
  });
  it('round-trips each onboarding model with unique widgets and preserves edits', () => {
    for (const id of Object.keys(presets) as (keyof typeof presets)[]) {
      const layout = presetLayout(id);
      assert.equal(new Set(layout.order).size, layout.order.length);
      assert.deepEqual(parseLayout(layout), layout);
      const edited = { ...layout, custom: true, order: layout.order.slice(1), updatedAt: 123 };
      assert.deepEqual(parseLayout(edited), edited);
    }
  });

  it('keeps both dashboard presets stable and independent of drafts', () => {
    const initial = presetLayout();
    assert.deepEqual(initial.order, [
      'publications',
      'intro',
      'now',
      'tonight',
      'next',
      'gem',
      'nearby',
      'activity',
      'pulse',
      'memories',
    ]);
    assert.deepEqual(presetLayout('daily').order, [
      'publications',
      'intro',
      'gem',
      'now',
      'tonight',
      'memories',
      'pulse',
      'activity',
      'nearby',
    ]);
    assert.equal(moveWidget(initial.order, 0, 2)[2], 'publications');
    assert.equal(moveWidget(initial.order, 0, -1), initial.order);
    assert.deepEqual(initial.order, presets.territory.order);
    assert.deepEqual(parseLayout(JSON.parse(JSON.stringify(initial))), initial);
  });

  it('migrates v1, including previously embedded content, without capping a custom dashboard', () => {
    assert.deepEqual(parseLayout(['free', 'free', 'obsolete', 'today', 'nearby', 'friends'])?.order, [
      'intro',
      'publications',
      'free',
      'today',
      'nearby',
      'pulse',
      'memories',
      'friends',
      'lumia',
    ]);
    assert.equal(parseLayout([]), null);
    assert.equal(parseLayout({ version: 3 }), null);
    const layout = { ...presetLayout('daily'), custom: true, order: allWidgets, updatedAt: 123 };
    assert.deepEqual(parseLayout({ ...layout, order: [...allWidgets, 'today', 'obsolete'] }), layout);
    assert.deepEqual(parseLayout({ ...layout, order: [] })?.order, []);
    assert.equal(allWidgets.length > 8, true);
    for (const id of allWidgets) {
      assert.equal(widgetRegistry[id].slot, id);
      assert.ok(widgetRegistry[id].description);
    }
  });

  it('keeps disabled widgets hidden and restores unavailable ones in place', () => {
    const order = presetLayout().order;
    assert.deepEqual(
      visibleWidgets(['today', 'free', 'next'], (id) => id !== 'next'),
      ['today', 'free'],
    );
    assert.deepEqual(
      visibleWidgets(['next'], (id) => id === 'nearby'),
      [],
    );
    assert.deepEqual(
      visibleWidgets(order, () => false),
      [],
    );
    assert.deepEqual(
      visibleWidgets(order, () => true),
      order,
    );
  });

  it('only activates shared data for its consumers', () => {
    assert.ok(Object.values(homeSources(['intro', 'weather'])).every((value) => !value));
    assert.equal(homeSources(['pulse']).pool, true);
    assert.equal(homeSources(['pulse']).radar, false);
    assert.equal(homeSources(['next']).pool, false);
    assert.equal(homeSources(['nearby']).agenda, false);
    assert.equal(homeSources(['free']).schedule, true);
    assert.equal(homeSources(['memories']).social, false);
    assert.equal(homeSources(['friends']).album, false);
    assert.ok(Object.values(homeSources(allWidgets)).every(Boolean));
  });
});

describe('home schedule', () => {
  const clock = new Date(2026, 8, 24, 14);
  const event = (id: string, start: string, end: string) => ({
    id,
    starts_at: '2026-09-24T' + start,
    ends_at: '2026-09-24T' + end,
    operating_hours: null,
    is_free: true,
    published_at: null,
  });
  it('counts the entire selection even above the radar and API page sizes', () => {
    const rows = Array.from({ length: 521 }, (_, i) => event(String(i), '18:00', '22:00'));
    const ids = scheduleIds(rows, clock);
    assert.equal(ids.tonight.length, 521);
    assert.equal(ids.now.length, 0);
    assert.equal(ids.afternoon.length, 0);
  });
  it('excludes finished events, counts overlaps and uses the selected local day', () => {
    const rows = [
      event('past', '08:00', '12:00'),
      event('live', '13:30', '15:00'),
      event('early', '17:00', '17:45'),
      event('night', '18:00', '22:00'),
      event('both', '16:00', '19:00'),
    ];
    const ids = scheduleIds(rows, clock);
    assert.deepEqual(ids.today, ['live', 'early', 'night', 'both']);
    assert.deepEqual(ids.free, ids.today);
    assert.deepEqual(ids.now, ['live']);
    assert.deepEqual(ids.afternoon, ['live', 'early', 'both']);
    assert.deepEqual(ids.tonight, ['night', 'both']);
    assert.deepEqual(scheduleIds(rows, new Date(2026, 8, 23), '2026-09-24').today.length, 5);
    assert.deepEqual(scheduleIds(rows, new Date(2026, 8, 24, 18)).afternoon, []);
  });
  it('respects opening hours across multiple days and the rolling publication window', () => {
    const row = {
      ...event('market', '09:00', '12:00'),
      ends_at: '2026-09-27T18:00',
      published_at: '2026-09-24T10:00',
      operating_hours: [
        { kind: 'fixed', open_days: [4, 5, 6], slots: [{ opens: '09:00', closes: '12:00' }] },
      ],
    };
    const ids = scheduleIds([row], clock);
    assert.deepEqual(ids.today, []);
    assert.deepEqual(ids.tonight, []);
    assert.deepEqual(ids.tomorrow, ['market']);
    assert.deepEqual(ids.weekend, ['market']);
    assert.deepEqual(ids.recent, ['market']);
    assert.deepEqual(scheduleIds([row], new Date(2026, 8, 25, 11)).recent, []);
  });
});

it('retains the complete selection after preview cache eviction and releases it on reset', () => {
  const events = Array.from({ length: 521 }, (_, index) => ({ id: String(index) }) as EventWithCreator);
  useTerritoryPinStore.getState().arm(events, 5);
  assert.deepEqual(selectedEvents(useTerritoryPinStore.getState(), events.slice(-400)), events);
  useTerritoryPinStore.getState().clear();
  assert.deepEqual(useTerritoryPinStore.getState().selection, []);
});

it('targets both columns and tall widgets, preserving temporarily unavailable widgets on drop', () => {
  const boxes = {
    today: { x: 16, y: 0, width: 156, height: 140 },
    free: { x: 180, y: 0, width: 156, height: 140 },
    nearby: { x: 0, y: 154, width: 352, height: 500 },
  };
  const ids = ['today', 'free', 'nearby'] as const;
  assert.equal(widgetAtPoint([...ids], boxes, 170, 90), 'today');
  assert.equal(widgetAtPoint([...ids], boxes, 222, 90), 'free');
  assert.equal(widgetAtPoint([...ids], boxes, 221, 158), 'nearby');
  assert.equal(widgetAtPoint([...ids], boxes, 221, 680), 'nearby');
  assert.equal(widgetAtPoint(['free'], boxes, 20, 40), 'free');
  assert.deepEqual(moveWidget(['today', 'gem', 'free', 'nearby'], 0, 2), ['gem', 'free', 'today', 'nearby']);
});

it('merges discovery widgets in place once and respects a later manual removal', () => {
  const legacy = { ...presetLayout(), custom: true, catalogVersion: 2 };
  const merged = parseLayout({ ...legacy, order: ['weather', 'recent', 'today', 'since'] })!;
  assert.deepEqual(merged.order, ['weather', 'publications', 'today']);
  assert.deepEqual(parseLayout(merged), merged);
  assert.deepEqual(parseLayout({ ...legacy, order: ['recent', 'intro', 'publications', 'since'] })?.order, [
    'intro',
    'publications',
  ]);
  assert.deepEqual(parseLayout({ ...merged, order: ['weather'] })?.order, ['weather']);
  assert.deepEqual(parseLayout({ ...legacy, order: [] })?.order, []);
});
