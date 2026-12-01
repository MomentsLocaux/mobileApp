import type { ImageSourcePropType } from 'react-native';
import {
  categoryMarkerImageKey,
  isCategoryVisualSlug,
  type CategoryVisualSlug,
} from './category-visuals';

type MapMarkerAsset = {
  source: ImageSourcePropType;
  /** Taxonomy color used to art-direct the baked highlights and shadows. */
  primaryColor: string;
};

/**
 * Category pins. Adding an asset here activates it on both maps without
 * changing their sources, image IDs, event payloads or interaction handlers.
 * PNG canvases are 64×76 logical pixels (1x/2x/3x), the 256×304 pin ratio.
 * Exhaustive typing prevents a new canonical category from silently missing its asset.
 */
export const CATEGORY_MAP_MARKER_ASSETS: Record<CategoryVisualSlug, MapMarkerAsset> = {
  'gastronomie-saveurs': {
    source: require('../../assets/map-markers/gastronomie-saveurs.png'),
    primaryColor: '#facc15',
  },
  'nature-bienetre': {
    source: require('../../assets/map-markers/nature-bienetre.png'),
    primaryColor: '#22c55e',
  },
  'arts-culture': {
    source: require('../../assets/map-markers/arts-culture.png'),
    primaryColor: '#7c3aed',
  },
  'marches-artisanat': {
    source: require('../../assets/map-markers/marches-artisanat.png'),
    primaryColor: '#0ea5e9',
  },
  'fetes-animations': {
    source: require('../../assets/map-markers/fetes-animations.png'),
    primaryColor: '#f97316',
  },
  'famille-enfants': {
    source: require('../../assets/map-markers/famille-enfants.png'),
    primaryColor: '#16a34a',
  },
  'ateliers-apprentissage': {
    source: require('../../assets/map-markers/ateliers-apprentissage.png'),
    primaryColor: '#6366f1',
  },
  'sport-loisirs': {
    source: require('../../assets/map-markers/sport-loisirs.png'),
    primaryColor: '#f43f5e',
  },
  'vie-locale': {
    source: require('../../assets/map-markers/vie-locale.png'),
    primaryColor: '#0ea5e9',
  },
  'insolite-ephemere': {
    source: require('../../assets/map-markers/insolite-ephemere.png'),
    primaryColor: '#a855f7',
  },
};

/** Same PNG as the map pin, for list/sheet chrome. Never tint these RGB assets. */
export function getCategoryMapMarkerSource(slug?: string | null): ImageSourcePropType | null {
  const key = slug?.trim().toLowerCase();
  if (!isCategoryVisualSlug(key)) return null;
  return CATEGORY_MAP_MARKER_ASSETS[key].source;
}

/** Shared textures, not one React view or texture per event. Never tint these RGB assets. */
export const MAP_MARKER_IMAGES = Object.fromEntries(
  Object.entries(CATEGORY_MAP_MARKER_ASSETS).map(([slug, asset]) => [
    categoryMarkerImageKey(slug as CategoryVisualSlug),
    asset.source,
  ]),
);

/** Logical 1× canvas. Densities are 128×152 and 192×228. */
export const MAP_PIN_CANVAS = { width: 64, height: 76 };

/** Displayed pin width in points. Height follows the 64:76 canvas. */
const MAP_PIN_DISPLAY_WIDTH = 48;

/**
 * The source art keeps 10 transparent pixels under the tip on a 304px canvas.
 * Offset is in image pixels and Mapbox multiplies it by iconSize, so the tip
 * stays on the coordinate at every selection scale.
 */
const MAP_PIN_TIP_OFFSET = (10 / 304) * MAP_PIN_CANVAS.height;

/** Mapbox queries this area around a tap, covering the pin head and the tip. */
export const MAP_MARKER_HITBOX = { width: 48, height: 64 };

export function getMapMarkerLayout(iconKey: string, selectionScale = 1) {
  const hasAsset = Object.prototype.hasOwnProperty.call(MAP_MARKER_IMAGES, iconKey);
  if (!hasAsset) {
    return {
      iconSize: selectionScale,
      iconAnchor: 'center' as const,
      iconOffset: [0, 0] as [number, number],
    };
  }
  return {
    iconSize: (MAP_PIN_DISPLAY_WIDTH / MAP_PIN_CANVAS.width) * selectionScale,
    iconAnchor: 'bottom' as const,
    iconOffset: [0, MAP_PIN_TIP_OFFSET] as [number, number],
  };
}
