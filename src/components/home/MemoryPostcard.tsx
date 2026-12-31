import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Star } from 'lucide-react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, typography } from '@/constants/theme';

const ink = colors.brand.ink;

// The stamp sits across the paper edge, outside the message's reading area.
export function PostcardPaper({ rated }: { rated: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient
        colors={rated ? ['#FFF9E5', '#FFE6B7', '#FFC5A6'] : ['#FCFFEB', '#D6F4DC', '#A8E5DB']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={styles.paper}
      />
      <View style={styles.stamp}>
        <Svg width={82} height={59} viewBox="0 0 82 59">
          <Rect
            x={34}
            y={3}
            width={44}
            height={52}
            fill={colors.brand.surface}
            stroke={colors.brand.surface}
            strokeWidth={4}
            strokeDasharray="3 2"
          />
          <Rect x={37} y={6} width={38} height={46} fill="#90D9DD" />
          <Circle cx={62} cy={23} r={9} fill="#FFDA66" />
          <Path d="M37 33 Q44 22 55 31 T75 27 V52 H37Z" fill={colors.brand.secondary} />
          <Path d="M37 43 Q56 42 65 34 L75 32 V52 H37Z" fill={ink} />
          <Path
            d="M42 16 Q45 15 47 18 Q48 15 52 15"
            stroke={ink}
            strokeWidth={1.4}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d="M3 32 Q12 26 23 31 T46 31 M3 37 Q12 31 23 36 T46 36 M3 42 Q12 36 23 41 T46 41"
            fill="none"
            stroke={ink}
            opacity={0.45}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </Svg>
      </View>
    </View>
  );
}

export function PostcardMark({ rating, standalone }: { rating: number | null; standalone: boolean }) {
  if (!rating)
    return (
      <View accessible accessibilityLabel="Témoignage" style={styles.mark}>
        <Svg width={64} height={32} viewBox="0 0 64 32">
          <Path
            d="M5 26 Q1 13 16 3 L20 8 Q12 14 13 17 Q22 17 20 25 Q16 33 5 26 M26 26 Q22 13 37 3 L41 8 Q33 14 34 17 Q43 17 41 25 Q37 33 26 26"
            fill="#087568"
          />
          <Path
            d="M48 13 L54 4 M52 19 L62 16 M51 25 L58 28"
            stroke="#ED7352"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </Svg>
      </View>
    );

  return (
    <View accessible accessibilityLabel={`Note de ${rating} sur 5`} style={styles.mark}>
      {standalone && (
        <Text style={styles.score}>
          {rating}
          <Text style={typography.h4}> / 5</Text>
        </Text>
      )}
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Star
            key={value}
            size={standalone ? 26 : 22}
            strokeWidth={1.6}
            color={value <= rating ? '#99520B' : '#AD8053'}
            fill={value <= rating ? '#FFBC23' : colors.warning[0]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { ...StyleSheet.absoluteFillObject, margin: 4, borderRadius: 2 },
  stamp: { position: 'absolute', top: -14, right: 7, transform: [{ rotate: '7deg' }] },
  mark: { alignSelf: 'flex-start', marginBottom: 8 },
  stars: { flexDirection: 'row', gap: 2 },
  score: { ...typography.h2, fontSize: 44, lineHeight: 50, color: ink, marginBottom: 4 },
});
