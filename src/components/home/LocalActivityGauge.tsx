import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Info, Sparkles } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';

type Props = {
  dated?: boolean;
  index: number | null;
  legend: string;
  onInfo: () => void;
};

export function LocalActivityGauge({ dated, index, legend, onInfo }: Props) {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(reduceMotion ? index ?? 0 : 0);
  const target = index ?? 0;

  useEffect(() => {
    if (index == null || reduceMotion) {
      setShown(index ?? 0);
      return;
    }
    const started = Date.now();
    let frame = 0;
    const tick = () => {
      const progress = Math.min(1, (Date.now() - started) / 700);
      setShown(Math.round(target * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, reduceMotion, target]);

  const radius = 74;
  const stroke = 12;
  const cx = 96;
  const cy = 88;
  const length = Math.PI * radius;
  const offset = length * (1 - (index == null ? 0 : shown) / 100);
  const arc = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dated ? 'Comprendre l’indice d’activité prévu' : 'Comprendre l’indice d’activité'}
        hitSlop={7}
        onPress={onInfo}
        style={styles.info}
      >
        <Text style={styles.caption}>{dated ? 'Indice d’activité prévu' : 'Indice d’activité locale'}</Text>
        <Info color={colors.brand.textSecondary} size={16} />
      </Pressable>
      <View style={styles.dial}>
        <Svg width={192} height={100} accessible={false}>
          <Path d={`${arc} Z`} fill={colors.brand.surface} stroke={colors.brand.surface} strokeWidth={22} />
          <Path d={arc} stroke="#E4EAE6" strokeWidth={stroke} strokeLinecap="round" fill="none" />
          {index != null && shown > 0 ? (
            <Path
              d={arc}
              stroke={colors.brand.secondary}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${length} ${length}`}
              strokeDashoffset={offset}
            />
          ) : null}
        </Svg>
        {index != null ? (
          <Text style={styles.value} accessibilityLabel={`Indice ${index} sur 100`} maxFontSizeMultiplier={1.2}>
            {shown}<Text style={styles.scale}> /100</Text>
          </Text>
        ) : null}
      </View>
      <View style={styles.pill}>
        <Text style={styles.legend}>{legend}</Text>
        <Sparkles color={colors.brand.secondary} size={16} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingHorizontal: spacing.l },
  info: {
    flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30, marginVertical: 7,
    borderRadius: 18, backgroundColor: colors.brand.page, paddingHorizontal: 10,
  },
  caption: { ...typography.label, color: colors.brand.text },
  dial: { marginTop: -10, alignItems: 'center', justifyContent: 'flex-end' },
  value: { ...typography.h2, color: colors.brand.text, position: 'absolute', fontSize: 32, lineHeight: 40, bottom: 8 },
  scale: { ...typography.h6, color: colors.brand.textSecondary },
  pill: {
    backgroundColor: '#FBF8EF', borderRadius: 22, paddingVertical: 6,
    marginTop: -7, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: spacing.md, minHeight: 28,
  },
  legend: { ...typography.label, color: colors.brand.text, textAlign: 'center', flexShrink: 1 },
});
