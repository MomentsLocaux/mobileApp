import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { actionPaths, brandIconArtwork, type BrandIconName } from '@/constants/brand-icon-artwork';
import { colors } from '@/constants/theme';
import { BrandMark } from './BrandMark';

export type { BrandIconName };
export type BrandIconProps = {
  name: BrandIconName;
  size?: number;
  /** Leaf fill instead of mint — tab focus, liked heart, drawer current row. */
  active?: boolean;
  color?: string;
  fillColor?: string;
};

const MINT = colors.primary[200];
const LEAF = colors.brand.secondary;
const INK = colors.brand.ink;
const HEART = colors.brand.error;

/** Duo végétal: mint (or leaf) fill, ink stroke. No gradient, filter or 3D. */
export const BrandIcon = React.memo(function BrandIcon({
  name,
  size = 26,
  active = false,
  color,
  fillColor,
}: BrandIconProps) {
  if (name === 'proposals') return <BrandMark size={size} treatment="leaf" />;
  const glyph = brandIconArtwork[name];
  const isHeart = name === 'heart';
  const stroke = color || (isHeart ? HEART : INK);
  const outline = name in actionPaths;
  const strokeWidth = outline ? 1.85 : 1.6;
  const fill = fillColor ?? (isHeart ? (active ? HEART : 'transparent') : outline ? 'none' : active ? LEAF : MINT);

  return (
    <Svg width={size} height={size} viewBox={outline ? '0 0 24 24' : '-1 -1 26 26'} accessible={false}>
      {glyph.body ? (
        <Path
          d={glyph.body}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {glyph.detail && !isHeart ? (
        <Path
          d={glyph.detail}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </Svg>
  );
});
