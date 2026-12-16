import React, { memo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { colors } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useWeatherMotion } from '@/hooks/useWeatherMotion';
import type { TerritoryWeather } from '@/hooks/useTerritoryWeather';
import { activityLevel } from '@/utils/territory-activity';
import type { Light } from '@/utils/territory-scene';
import type { WeatherKind } from '@/utils/weather-forecast';

const palettes = {
  dawn: ['#9FCED9', '#FFE3C4', '#B4BF84', '#839E57', '#B5CE69', '#497C57', '#BD7857'],
  day: ['#A4DFE4', '#FFFDE4', '#B4D999', '#84B94B', '#C4DE68', '#43845A', '#53865A'],
  dusk: ['#948EBE', '#FFD19A', '#A1A078', '#668559', '#91AD53', '#395D50', '#935348'],
  night: ['#202E5D', '#758CBB', '#546D90', '#355978', '#406970', '#203F52', '#25395A'],
};

export const LANDSCAPE_HEIGHT = 202;
const canvas = { width: '100%', height: '100%', viewBox: '0 0 400 200', preserveAspectRatio: 'none' } as const;

function Cloud({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M0 13Q1 4 11 7C15 -5 33 -2 35 8Q46 5 49 14Q23 17 0 13Z" />
    </G>
  );
}

function Balloon({ x, y, color, size }: { x: number; y: number; color: string; size: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${size})`}>
      <Path d="M-4 12L-3 19H3L4 12" stroke="#674F38" strokeWidth={0.9} fill="none" />
      <Rect x={-3} y={18} width={6} height={4} rx={1} fill="#955533" />
      <Path d="M-4 14C-24 -6 -9 -15 0 -15S24 -6 4 14Z" fill={color} />
      <Path d="M-2 14Q-14 -9 0 -15Q14 -9 2 14Z" fill="#FFF6CF" />
      <Path d="M0 -15Q-4 -5 0 14Q4 -5 0 -15" fill={color} />
    </G>
  );
}

type ArtProps = { level: number; light: Light; weather: WeatherKind; animate: boolean };

export const VillageScene = memo(function VillageScene({ level, light, weather, animate }: ArtProps) {
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const night = light === 'night';
  const lit = night || light === 'dusk';
  const snow = weather === 'snow';
  const storm = weather === 'thunder';
  const wet = storm || weather === 'rain' || weather === 'drizzle';
  const overcast = wet || snow || weather === 'fog' || weather === 'cloudy';
  const fair = !overcast && weather !== 'unknown';
  const [sky, horizon, distant, field, grass, leaf, roof] = palettes[light];
  const windows = lit ? '#FFE598' : '#406254';
  const drift = useWeatherMotion(animate, 9200);
  const float = useWeatherMotion(animate && level >= 2 && fair && !night, 3700);
  const sparkle = useWeatherMotion(animate && (night || level >= 3), 2100);
  const fall = useWeatherMotion(animate && (wet || snow), snow ? 4900 : weather === 'drizzle' ? 1700 : 930, true);
  const house = (x: number, y: number, size: number, tower = false) => (
    <G transform={`translate(${x} ${y}) scale(${size})`}>
      <Rect x={-16} y={-17} width={32} height={18} fill={lit ? '#E1CFB4' : '#FFFEED'} />
      <Path d="M4 -16L11 -26L18 -16V1H4Z" fill={lit ? '#B9AAA6' : '#E5E8CC'} />
      <Path d="M-19 -16L-12 -27H12L4 -16Z" fill={snow ? '#F8FCFF' : roof} />
      <Path d="M3 -16L11 -27L19 -16" stroke={roof} strokeWidth={2} fill="none" />
      <Path d="M8 1V-7A3 3 0 0 1 14 -7V1Z" fill={roof} />
      {[-12, -6, 0].map(i => <Rect key={i} x={i} y={-12} width={3} height={6} rx={1.5} fill={windows} />)}
      {tower && <G>
        <Rect x={-11} y={-36} width={10} height={29} fill="#FFF9E5" />
        <Path d="M-13 -35L-6 -54L1 -35Z" fill={roof} />
        <Circle cx={-6} cy={-54} r={1.4} fill="#EDB744" />
        <Rect x={-7.5} y={-32} width={3} height={6} rx={1.5} fill={windows} />
      </G>}
    </G>
  );
  return (
    <View pointerEvents="none" accessible={false} style={styles.art}>
      <Svg {...canvas}>
        <Defs>
          <LinearGradient id={'territorySky' + id} x1="0" x2="0" y1="0" y2="100%">
            <Stop offset="0" stopColor={storm ? '#484F75' : overcast && !night ? '#91ABBB' : sky} />
            <Stop offset="0.7" stopColor={overcast && !night ? '#DFE8E8' : horizon} />
          </LinearGradient>
        </Defs>
        <Rect width={400} height={200} fill={'url(#territorySky' + id + ')'} />
        {fair && (night ? <Path transform="translate(9 11)" d="M62 36A15 15 0 1 0 80 54A17 17 0 0 1 62 36" fill="#FFF5C9" /> :
          <G transform={`translate(66 ${light === 'day' ? 56 : 78})`}>
            <Circle r={29} fill="#FFF8C1" opacity={0.32} /><Circle r={20} fill="#FFECB0" opacity={0.68} />
            <Circle r={15} fill="#FFCF59" />
          </G>)}
      </Svg>
      <Animated.View style={[styles.layer, { transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-9, 9] }) }] }]}>
        <Svg {...canvas}>
          <G fill={storm ? '#49516D' : night ? '#A8B9DA' : '#FFFFFF'} opacity={night && !overcast ? 0.18 : 0.77}>
            <Cloud x={-9} y={56} scale={1.15} /><Cloud x={352} y={76} scale={0.78} />
            {overcast && <><Cloud x={26} y={32} scale={1.65} /><Cloud x={293} y={41} scale={1.9} /><Cloud x={68} y={77} /></>}
          </G>
        </Svg>
      </Animated.View>
      <View style={styles.layer}>
        <Svg {...canvas}>
          <Path d="M0 76Q50 91 135 134Q216 156 271 119Q349 75 400 79V200H0Z" fill={snow ? '#BDCED6' : distant} />
          <Path d="M0 107Q95 99 180 158Q300 86 400 106V200H0Z" fill={snow ? '#CFDFE1' : field} />
          {[[8,121,23],[26,123,12],[82,132,13],[96,135,8],[301,128,9],[320,124,16],[378,106,16],[396,110,24]].map(([x,y,r]) => (
            <G key={x}>
              <Ellipse cx={x} cy={y-r} rx={r*0.81} ry={r*1.28} fill={leaf} />
              <Ellipse cx={x-r*0.22} cy={y-r*1.4} rx={r*0.63} ry={r*0.86} fill={snow ? '#EFF7FF' : grass} opacity={snow ? 0.95 : 0.52} />
              <Path d={`M${x} ${y+4}v-${r*1.45}m0 ${r*0.7}l-${r*0.34} -${r*0.38}`} stroke={roof} strokeWidth={1.7} />
            </G>
          ))}
          {house(67,127,0.7)}{house(43,124,0.93,true)}{house(364,110,0.7)}{house(341,117,1.04)}
          <Path d="M0 118Q110 131 191 160Q281 122 400 106V200H0Z" fill={snow ? '#F3FAFE' : grass} />
          <Path d="M0 151Q85 121 198 174Q304 145 400 122V200H0Z" fill={snow ? '#DDEBF5' : field} opacity={0.8} />
          <Path d="M346 115Q371 119 332 129T377 164H351Q284 137 328 127T346 115" fill={lit ? '#B4AD91' : '#FFF3C8'} opacity={0.85} />
          {level >= 1 && <G>
            {!overcast && !night && [0,1,2].map(n => <Path key={n} d={`M${79+n*11} ${84-n*7}q4 -1 6 3q2 -5 6 -5`} fill="none" stroke={leaf} strokeWidth={1.4} strokeLinecap="round" />)}
            {!snow && Array.from({ length: 28 }, (_, i) => <Circle key={i} cx={(i%2 ? 306 : 1)+(i*29%93)} cy={134+i*17%26} r={1+i%3*0.5} fill={['#FFDC53','#FFFBE3','#FF9982'][i%3]} />)}
          </G>}
          {level >= 2 && [0, 1].map(side => (
            <G key={side} transform={side ? 'translate(400 0) scale(-1 1)' : undefined}>
              <Path d="M-5 102Q48 150 102 119" stroke={leaf} fill="none" strokeWidth={1.1} />
              {Array.from({ length: 9 }, (_, i) => {
                const t = (i+1)/10;
                return <Path key={i} transform={`translate(${107*t-5} ${102+96*t-79*t*t})`} d="M-4 0H4L0 9Z" fill={['#FFCD45','#FFF8D6','#EB6A59','#3FAF99'][i%4]} />;
              })}
            </G>
          ))}
          {weather === 'fog' && [93,112,137].map(y => <Ellipse key={y} cx={200} cy={y} rx={240} ry={9} fill="#F2F9F9" opacity={0.57} />)}
          {storm && <Path d="M339 64L328 81H336L330 93L347 74H339L345 64Z" fill="#FFF1AA" />}
        </Svg>
      </View>
      {level >= 2 && fair && !night && <Animated.View style={[styles.layer, { transform: [{ translateY: float.interpolate({inputRange: [0,1], outputRange: [2,-5]}) }] }]}>
        <Svg {...canvas}>
          <Balloon x={level >= 3 ? 319 : 338} y={level >= 3 ? 65 : 55} color="#E76B4A" size={1.06} />
          {level >= 3 && <Balloon x={291} y={78} color="#2B9E91" size={0.66} />}
        </Svg>
      </Animated.View>}
      {(night || level >= 3) && <Animated.View style={[styles.layer, { opacity: sparkle.interpolate({inputRange: [0,1], outputRange: [0.65,1]}) }]}>
        <Svg {...canvas}>
          {night && !overcast && Array.from({length: 21}, (_,i) => <Circle key={i} cx={i*67%400} cy={30+i*29%54} r={i%3 ? 1 : 1.6} fill="#FFFDE5" />)}
          {level >= 3 && [0,1].map(side => <G key={side} transform={side ? 'translate(400 0) scale(-1 1)' : undefined}>
            <Path d="M0 19Q53 63 111 35" stroke={leaf} strokeWidth={1} fill="none" />
            {Array.from({length: 8}, (_,i) => {
              const t=(i+0.5)/8;
              const x=106*t+5*t*t;
              const y=22+88*t-72*t*t;
              return <G key={i}><Circle cx={x} cy={y} r={7} fill="#FFF0A1" opacity={0.4} /><Circle cx={x} cy={y} r={3.3} fill={i%2 ? '#FFBE37' : '#FFFBE3'} /></G>;
            })}
          </G>)}
        </Svg>
      </Animated.View>}
      {(wet || snow) && <Animated.View style={[styles.precipitation, { transform: [{ translateY: fall.interpolate({inputRange: [0,1], outputRange: [-64,0]}) }] }]}>
        <Svg width="100%" height={384}>
          {Array.from({length: 6}, (_, row) => <G key={row} transform={`translate(0 ${row*64})`}>
            {Array.from({length: weather === 'drizzle' ? 9 : 22}, (_,i) => {
              const x = (i*37%100)+'%';
              const y = i*43%64;
              return snow ? <Circle key={i} cx={x} cy={y} r={1+i%3*0.55} fill="white" /> :
                <Line key={i} x1={x} x2={x} y1={y} y2={y+8} stroke={night ? '#C1DEF3' : '#598DA9'} strokeWidth={1.2} opacity={0.62} />;
            })}
          </G>)}
        </Svg>
      </Animated.View>}
      <Svg {...canvas} style={styles.layer}>
        <Defs><LinearGradient id={'edgeFade' + id} x1="0" x2="0" y1="0" y2="100%">
          {[0,0.19,0.72,1].map((offset,i) => <Stop key={offset} offset={offset} stopColor={colors.brand.page} stopOpacity={i===0 || i===3 ? 1 : 0} />)}
        </LinearGradient></Defs>
        <Rect width={400} height={200} fill={'url(#edgeFade' + id + ')'} />
      </Svg>
    </View>
  );
});

export function TerritoryLandscape({ conditions, visible, index }: {
  conditions: TerritoryWeather; visible: boolean; index: number | null;
}) {
  const { light, weather, running } = conditions;
  const reduced = useReduceMotion(true);
  return <VillageScene light={light} weather={weather} level={activityLevel(index ?? 0)} animate={visible && running && !reduced} />;
}

const styles = StyleSheet.create({
  art: { position: 'absolute', top: 0, left: 0, width: '100%', height: LANDSCAPE_HEIGHT, overflow: 'hidden' },
  layer: { ...StyleSheet.absoluteFillObject },
  precipitation: { position: 'absolute', left: 0, right: 0, top: 0 },
});
