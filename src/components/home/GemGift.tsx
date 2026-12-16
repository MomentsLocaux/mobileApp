import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '@/constants/theme';

const art = { width: '100%', height: '100%', viewBox: '0 0 240 240' } as const;

export function GemGift({ progress }: { progress?: Animated.Value }) {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const paint = (key: string) => 'url(#' + key + id + ')';
  const lid = progress && {
    opacity: progress.interpolate({ inputRange: [0, 0.26, 0.44], outputRange: [1, 1, 0], extrapolate: 'clamp' }),
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 0.15, 0.32, 0.45], outputRange: [0, -126, -160, -134], extrapolate: 'clamp' }) },
      { translateX: progress.interpolate({ inputRange: [0, 0.45], outputRange: [0, 110], extrapolate: 'clamp' }) },
      { rotate: progress.interpolate({ inputRange: [0, 0.45], outputRange: ['0deg', '47deg'], extrapolate: 'clamp' }) },
    ],
  };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Svg {...art}>
        <Defs>
          <LinearGradient id={'body'+id} x1="0%" y1="0%" x2="95%" y2="100%">
            <Stop stopColor="#79B914" /><Stop offset="0.35" stopColor="#29823D" /><Stop offset="1" stopColor="#064832" />
          </LinearGradient>
          <RadialGradient id={'glow'+id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop stopColor="#FFFDE8" /><Stop offset="0.45" stopColor="#FFDE55" stopOpacity={0.88} /><Stop offset="1" stopColor="#F8CA30" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={120} cy={214} rx={91} ry={10} fill="#E8B22C" opacity={0.26} />
        <Path d="M37 106L200 101L194 197Q194 204 187 205L77 214L49 205Q44 204 44 198Z" fill="#115B30" />
        <Path d="M68 116L201 104L194 197Q194 204 187 205L77 214Q71 214 71 208Z" fill={paint('body')} />
        <Path d="M45 115L56 119L62 209L51 206Z" fill="#90C91E" />
        <Path d="M36 106L165 96L202 105L69 120Z" fill="#FFDA44" />
        <Ellipse cx={120} cy={106} rx={116} ry={46} fill={paint('glow')} />
        <Path d="M116 149C118 130 153 126 152 146C151 160 134 159 134 171" fill="none" stroke="#FFFDE7" strokeWidth={10} strokeLinecap="round" />
        <Circle cx={134} cy={187} r={5.8} fill="#FFFDE7" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, lid]}>
        <Svg {...art}>
          <Defs>
            <LinearGradient id={'lime'+id} x1="0%" y1="10%" x2="96%" y2="70%">
              <Stop stopColor="#5E9B06" /><Stop offset="0.5" stopColor="#B6DB19" /><Stop offset="1" stopColor="#78B20E" />
            </LinearGradient>
            <LinearGradient id={'silk'+id} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop stopColor="#E1F44D" /><Stop offset="0.5" stopColor="#AFD31E" /><Stop offset="1" stopColor="#62960E" />
            </LinearGradient>
          </Defs>
          <Path d="M26 92L166 79L213 88L64 106Z" fill="#D9EA58" />
          <Path d="M26 92L64 103L65 128L30 117Q26 116 26 112Z" fill="#498618" />
          <Path d="M64 103L213 88L212 108Q212 114 207 114L65 128Z" fill={paint('lime')} />
          <Path d="M26 92L64 103L213 88" stroke="#E1F27F" strokeWidth={2} fill="none" />
          <Path d="M119 88L46 98L47 122L57 125L56 101L132 90Z" fill="#C5E33F" />
          <Path d="M104 85L124 97L125 122L146 120L146 95L125 83Z" fill="#E2EE58" />
          {[false,true].map(flip => (
            <G key={String(flip)} transform={flip ? 'translate(236 -4) scale(-1 1)' : undefined}>
              <Path d="M120 85Q80 13 54 46Q28 78 115 90Z" fill={paint('silk')} />
              <Path d="M110 82Q59 54 54 63Q52 77 110 86Z" fill="#407412" />
              <Path d="M56 46Q79 21 112 74Q78 35 56 46Z" fill="#E8F67B" />
            </G>
          ))}
          <Rect x={105} y={71} width={27} height={21} rx={8} fill={paint('lime')} />
        </Svg>
      </Animated.View>
      {[[26,60,8],[198,43,10],[221,152,6],[24,174,5]].map(([x,y,r]) => (
        <View key={x} style={[styles.glint,{left: (x/2.4)+'%' as `${number}%`, top: (y/2.4)+'%' as `${number}%`, width:r,height:r}]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  glint: { position: 'absolute', backgroundColor: colors.brand.warning, transform: [{rotate:'45deg'}], borderRadius: 2 },
});
