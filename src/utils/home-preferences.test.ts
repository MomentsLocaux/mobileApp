import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  allWidgets,
  defaultPlace,
  homeSources,
  parseLayout,
  presetLayout,
  presets,
  widgetRegistry,
  moveWidget,
  parseHomePlace,
  visibleWidgets,
} from './home-preferences';
import { useDiscoveryFiltersStore } from '../store/discoveryFiltersStore';

describe('personal dashboard', () => {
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

  it('keeps both eight-widget presets stable and independent of drafts', () => {
    const initial = presetLayout();
    assert.deepEqual(initial.order, [
      'intro',
      'activity',
      'indicators',
      'nearby',
      'gem',
      'pulse',
      'memories',
      'challenges',
    ]);
    assert.deepEqual(presetLayout('daily').order, [
      'intro',
      'gem',
      'indicators',
      'memories',
      'pulse',
      'challenges',
      'activity',
      'nearby',
    ]);
    assert.equal(moveWidget(initial.order, 0, 2)[2], 'intro');
    assert.equal(moveWidget(initial.order, 0, -1), initial.order);
    assert.deepEqual(initial.order, presets.territory.order);
    assert.deepEqual(parseLayout(JSON.parse(JSON.stringify(initial))), initial);
  });

  it('migrates v1, including previously embedded content, without capping a custom dashboard', () => {
    assert.deepEqual(parseLayout(['free', 'free', 'obsolete', 'today', 'nearby', 'friends'])?.order, [
      'intro',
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
      visibleWidgets(['recent', 'since', 'next'], (id) => id !== 'next'),
      ['recent', 'since'],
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
    assert.equal(homeSources(['free']).overview, true);
    assert.equal(homeSources(['memories']).social, false);
    assert.equal(homeSources(['friends']).album, false);
    assert.ok(Object.values(homeSources(allWidgets)).every(Boolean));
  });
});
