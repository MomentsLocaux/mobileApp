import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { DISCOVERY_DEFAULT_RADIUS_KM } from '../constants/filters';
import { resolveTerritoryContext } from '../utils/territory-activity';
import { useMapTransferStore } from './mapTransferStore';
import { useDiscoveryFiltersStore } from './discoveryFiltersStore';

describe('discovery filter store', () => {
  beforeEach(() => {
    useDiscoveryFiltersStore.getState().reset();
  });

  it('uses GPS for Sorties du jour after leaving a searched city', () => {
    const store = useDiscoveryFiltersStore.getState();
    const paris = { latitude: 48.8566, longitude: 2.3522 };
    const gps = { latitude: 48.69, longitude: 6.18 };
    store.setPlace({ center: paris, city: 'Paris', label: 'Paris', postalCode: '75001', radiusKm: 30 });
    store.commitSearch();
    const previous = useDiscoveryFiltersStore.getState();
    store.resetPlaceToGps();
    const current = useDiscoveryFiltersStore.getState();
    assert.deepEqual(current.place, { center: null, radiusKm: 30 });
    assert.ok(current.searchRevision > previous.searchRevision);
    const zone = resolveTerritoryContext({
      manual: current.place.center ?? null, gps, residence: paris, radiusKm: current.place.radiusKm,
    });
    assert.equal(zone.source, 'gps');
    assert.ok(zone.center);
    const transfer = useMapTransferStore.getState().setHomeTransfer({ ...zone.center, radiusKm: zone.radiusKm });
    assert.deepEqual(transfer.focus, { ...gps, radiusKm: 30 });
    useMapTransferStore.getState().clearHomeTransfer();
  });

  it('keeps status and search criteria cumulative', () => {
    const store = useDiscoveryFiltersStore.getState();
    store.setContent({ categories: ['music'] });
    store.commitSearch();
    store.setStatus('upcoming');

    const current = useDiscoveryFiltersStore.getState();
    assert.equal(current.status, 'upcoming');
    assert.deepEqual(current.content.categories, ['music']);
    assert.equal(current.searchApplied, true);
  });

  it('resolves past status against future date criteria', () => {
    const store = useDiscoveryFiltersStore.getState();
    store.setWhen({ preset: 'tomorrow' });
    store.setStatus('past');

    const current = useDiscoveryFiltersStore.getState();
    assert.equal(current.status, 'past');
    assert.deepEqual(current.when, { includePast: false });
  });

  it('clears search criteria without changing status or presentation', () => {
    const store = useDiscoveryFiltersStore.getState();
    store.setStatus('live');
    store.setPlace({
      center: { latitude: 49.61, longitude: 6.13 },
      label: 'Luxembourg',
      radiusKm: 25,
    });
    store.setSort('map', 'distance');
    store.setMapMode('satellite');
    store.commitSearch();

    store.clearSearchCriteria();

    const current = useDiscoveryFiltersStore.getState();
    assert.equal(current.status, 'live');
    assert.deepEqual(current.place, {
      center: null,
      radiusKm: DISCOVERY_DEFAULT_RADIUS_KM,
    });
    assert.deepEqual(current.sort.map, { sortBy: 'distance', sortOrder: undefined });
    assert.equal(current.mapMode, 'satellite');
    assert.equal(current.searchApplied, false);
  });

  it('resets all criteria while preserving each surface preference', () => {
    const store = useDiscoveryFiltersStore.getState();
    store.setStatus('upcoming');
    store.setContent({ tags: ['family'], duration: ['long'] });
    store.setSort('home', 'date', 'asc');
    store.setSort('map', 'popularity', 'desc');
    store.setMapMode('satellite');

    store.resetCriteria();

    const current = useDiscoveryFiltersStore.getState();
    assert.equal(current.status, 'all');
    assert.equal(current.when.preset, 'today');
    assert.deepEqual(current.content.tags, []);
    assert.deepEqual(current.content.duration, []);
    assert.deepEqual(current.sort.home, { sortBy: 'date', sortOrder: 'asc' });
    assert.deepEqual(current.sort.map, { sortBy: 'popularity', sortOrder: 'desc' });
    assert.equal(current.mapMode, 'satellite');
  });

  it('removes one recent place without clearing the others', () => {
    const store = useDiscoveryFiltersStore.getState();
    store.addPlaceHistory('Luxembourg');
    store.addPlaceHistory('Metz');

    store.removePlaceHistory('Luxembourg');

    assert.deepEqual(useDiscoveryFiltersStore.getState().placeHistory, ['Metz']);
  });

  it('keeps a custom past day instead of collapsing to include-past only', () => {
    const store = useDiscoveryFiltersStore.getState();
    store.setWhen({
      startDate: '2026-08-01',
      endDate: '2026-08-01',
      includePast: true,
    });

    const current = useDiscoveryFiltersStore.getState();
    assert.equal(current.when.startDate, '2026-08-01');
    assert.equal(current.when.endDate, '2026-08-01');
    assert.equal(current.when.includePast, true);
  });

  it('publishes search criteria and presentation in one atomic update', () => {
    const beforeRevision = useDiscoveryFiltersStore.getState().searchRevision;
    let updates = 0;
    const unsubscribe = useDiscoveryFiltersStore.subscribe(() => {
      updates += 1;
    });

    const committed = useDiscoveryFiltersStore.getState().applySearchCriteria(
      {
        when: { preset: 'tomorrow' },
        place: {
          center: { latitude: 49.61, longitude: 6.13 },
          label: 'Luxembourg',
          radiusKm: 20,
        },
        content: {
          categories: ['music'],
          subcategories: ['concert'],
          tags: ['jazz'],
          query: 'jazz',
          duration: ['long'],
        },
      },
      {
        status: 'all',
        surface: 'map',
        sort: { sortBy: 'date', sortOrder: 'asc' },
        applied: true,
      }
    );
    unsubscribe();

    const current = useDiscoveryFiltersStore.getState();
    assert.equal(updates, 1);
    assert.equal(current.searchRevision, beforeRevision + 1);
    assert.equal(current.searchApplied, true);
    assert.equal(current.status, 'all');
    assert.deepEqual(current.content.tags, ['jazz']);
    assert.deepEqual(current.content.duration, ['long']);
    assert.deepEqual(current.sort.map, { sortBy: 'date', sortOrder: 'asc' });
    assert.deepEqual(committed.content, current.content);
  });
});
