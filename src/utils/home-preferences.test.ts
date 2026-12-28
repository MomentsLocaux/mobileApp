import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { allWidgets, defaultPlace, defaultWidgets, maxWidgets, moveWidget, parseHomePlace, parseWidgets, visibleWidgets } from './home-preferences';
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
      store.applySearchCriteria({ place: parseHomePlace(JSON.parse(JSON.stringify(home))),
        when: {preset}, content: {...before.content, query: ''} }, {fromHome: true});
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
    assert.deepEqual(parseHomePlace({ center: null, radiusKm: 20, label: 'Paris' }), { center: null, radiusKm: 20 });
    assert.equal(parseHomePlace({ center: { latitude: 91, longitude: 0 }, radiusKm: 20, label: 'Paris' }), defaultPlace);
  });

  it('validates versioned orders and keeps drafts independent', () => {
    assert.deepEqual(parseWidgets(['free', 'free', 'obsolete', 'today']), ['free', 'today']);
    assert.deepEqual(parseWidgets([]), defaultWidgets);
    assert.equal(parseWidgets(allWidgets).length, maxWidgets);
    assert.deepEqual(moveWidget(defaultWidgets, 0, 2), ['free', 'since', 'today', 'next', 'gem']);
    assert.equal(defaultWidgets[0], 'today');
    assert.equal(moveWidget(defaultWidgets, 0, -1), defaultWidgets);
  });

  it('falls back for first visits or empty agendas without duplicate cards', () => {
    assert.deepEqual(visibleWidgets(defaultWidgets, id => !['since', 'next', 'gem'].includes(id)),
      ['today', 'free', 'recent', 'nearby']);
    assert.deepEqual(visibleWidgets(['recent', 'since', 'next', 'nearby'], id => id !== 'next'), ['since', 'nearby']);
    assert.deepEqual(visibleWidgets(['gem'], () => false), []);
  });
});
