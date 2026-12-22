import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { type CategoryVisualSlug, isCategoryVisualSlug } from '@/constants/category-visuals';
import { colors } from '@/constants/theme';

const paper = colors.brand.surface;
const ink = colors.brand.ink;

// A single dark contour keeps the silhouettes readable even with a light taxonomy color.
const artwork: Record<CategoryVisualSlug, (accent: string) => React.ReactNode> = {
  'arts-culture': accent => <>
    <Path d="M5 10 18 4l7 16-13 6Z" fill={accent} />
    <Rect x={6} y={9} width={22} height={18} rx={4} fill={paper} />
    <Circle cx={21.5} cy={14.5} r={2.2} stroke="none" fill={accent} />
    <Path d="m6 22 5-5q1.5-1.6 3 0l6 6 3-3q1-1 2 0l3 3q0 4-4 4H10q-4 0-4-4Z" fill={accent} />
  </>,
  'marches-artisanat': accent => <>
    <Path d="m6 10-1.5 14Q4 28 8 28h16q4 0 3.5-4L26 10Z" fill={paper} />
    <Path d="M6 10h20l-1 11q-.3 3-4 3H5Z" fill={accent} stroke="none" />
    <Path d="M6 10h20M11 13V9a5 5 0 0 1 10 0v4" />
    <Path d="M12 17q4 6 8 0" />
  </>,
  'fetes-animations': accent => <>
    <Path d="m5 26 6-16q2 5 11 11L6 28q-2 .6-1-2Z" fill={accent} />
    <Path d="M9 16q2 5 7 7M7 21l3 5" />
    <Path d="M11 10c3-3 14 8 11 11S8 13 11 10Z" fill={paper} />
    <Path d="M18 14q0-5 5-5t4-5M21 17q4-3 7 0M15 10q2-4-1-6" />
    <Circle cx={26} cy={23} r={1.7} stroke="none" fill={accent} />
    <Circle cx={7} cy={6} r={1.7} stroke="none" fill={accent} />
  </>,
  'famille-enfants': accent => <>
    <Circle cx={13} cy={14} r={10} fill={paper} />
    <Path d="M9 12v1m7-1v1m-6 4q2 3 5 0" />
    <Circle cx={21} cy={20} r={8} fill={accent} />
    <Path d="M18 18v1m6-1v1m-5 4q2 2 4 0" />
  </>,
  'gastronomie-saveurs': accent => <>
    <Path d="M10 12q-2-2 0-4t0-4m6 8q-2-2 0-4m6 4q-2-2 0-4t0-4" />
    <Path d="M12 24h8v4h-8Z" fill={paper} />
    <Path d="M3 16h26a13.6 13.6 0 0 1-26 0Z" fill={accent} />
    <Path d="M8 19q1 2 4 3" stroke={paper} />
  </>,
  'nature-bienetre': accent => <>
    <Circle cx={8} cy={9} r={4} fill={paper} />
    <Path d="M8 24C3 8 21 12 27 4c1 16-5 26-19 20Z" fill={accent} />
    <Path d="M5 28 21 14m-7 6h6" />
  </>,
  'ateliers-apprentissage': accent => <>
    <Path d="M5 27 6 20 21 5q2-2 4 0l2 2q2 2 0 4L12 26Z" fill={accent} />
    <Path d="m6 20 6 6-7 1Zm12-12 6 6M16 27h11" fill={paper} />
    <Path d="m9 4 1.3 3.7L14 9l-3.7 1.3L9 14l-1.3-3.7L4 9l3.7-1.3Z" fill={paper} />
  </>,
  'sport-loisirs': accent => <>
    <G rotation={-24} origin="16, 16">
      <Circle cx={16} cy={16} r={12} fill={accent} />
      <Path d="M4 16h24M16 4v24M8 7q8 9 0 18M24 7q-8 9 0 18" />
    </G>
  </>,
  'vie-locale': accent => <>
    <Path d="M14 15 22 8l7 7v11H14Z" fill={paper} />
    <Path d="m3 13 9-8 9 8v14H3Z" fill={accent} />
    <Path d="M9 27v-8a3 3 0 0 1 6 0v8M25 17v3" />
    <Circle cx={12} cy={11} r={1.4} fill={ink} stroke="none" />
  </>,
  'insolite-ephemere': accent => <>
    <Path d="M15 3q2 10 12 13-10 2-12 13Q13 18 3 16 13 13 15 3Z" fill={accent} />
    <Path d="M25 4v6m-3-3h6M6 23v4m-2-2h4" />
    <Circle cx={15} cy={16} r={2} fill={paper} stroke="none" />
  </>,
};

export const CategoryGlyph = React.memo(function CategoryGlyph({ slug, accent }: { slug: string; accent: string }) {
  const key = slug?.trim().toLowerCase() ?? '';
  return (
    <Svg width={30} height={30} viewBox="0 0 32 32" accessible={false}>
      <G stroke={ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {isCategoryVisualSlug(key) ? artwork[key](accent) : (
          <Path d="M5 6h11l12 12-10 10L5 15ZM10 10v1" fill={accent} />
        )}
      </G>
    </Svg>
  );
});
