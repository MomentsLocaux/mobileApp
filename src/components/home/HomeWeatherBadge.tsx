import React, { useMemo, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow,
  Droplet, Moon, Sun, Sunrise, Sunset, Wind,
} from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import type { TerritoryWeather } from '@/hooks/useTerritoryWeather';
import { useWeatherMotion } from '@/hooks/useWeatherMotion';
import { todayWeather } from '@/utils/territory-scene';
import { weatherSummary, type WeatherKind } from '@/utils/weather-forecast';
import { TerritoryInfoModal } from './TerritoryInfoModal';

const icons = {
  clear: Sun, cloudy: Cloud, fog: CloudFog, drizzle: CloudDrizzle,
  rain: CloudRain, snow: CloudSnow, thunder: CloudLightning, unknown: Cloud,
};

function WeatherIcon({ weather, night, size }: { weather: WeatherKind; night: boolean; size: number }) {
  const Icon = weather === 'clear' && night ? Moon : icons[weather];
  return <Icon size={size} strokeWidth={2} color={Icon === Sun ? colors.brand.warning : colors.brand.text}
    fill={Icon === Sun ? colors.brand.warning : colors.brand.surfaceMuted} />;
}

type Props = { conditions: TerritoryWeather; place?: string | null };

function WeatherDay({ conditions, place }: Props) {
  const { forecast, now, temperature, weather, light } = conditions;
  const day = useMemo(() => todayWeather(now, forecast), [now, forecast]);
  const current = day?.hours[0];
  return (
    <>
      <Text style={styles.secondary}>{place || 'Ton territoire'} · Heure locale</Text>
      <View style={styles.summary}>
        <View style={styles.line}>
          <WeatherIcon weather={weather} night={light === 'night'} size={34} />
          {temperature != null && <Text style={styles.degrees}>{temperature}°</Text>}
          <Text style={styles.heading}>{weatherSummary(weather)}</Text>
        </View>
        {day?.min != null && day.max != null && (
          <Text style={styles.body}>Min. {day.min}°   ·   Max. {day.max}°</Text>
        )}
        <View style={styles.line}>
          {current?.precipitation != null && <View style={styles.stat}>
            <Droplet size={16} color={colors.brand.text} />
            <Text style={styles.body}>Précipitations {current.precipitation} %</Text>
          </View>}
          {current?.wind != null && <View style={styles.stat}>
            <Wind size={16} color={colors.brand.text} />
            <Text style={styles.body}>Vent {current.wind} km/h</Text>
          </View>}
        </View>
      </View>
      {day && day.hours.length > 1 && <>
        <Text style={styles.heading}>Heure par heure</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hours}>
          {day.hours.map(hour => (
            <View key={hour.time} style={styles.hour} accessible accessibilityLabel={[
              hour.label, weatherSummary(hour.weather), hour.temperature == null ? null : hour.temperature + ' °C',
              hour.precipitation == null ? null : 'Précipitations ' + hour.precipitation + ' %',
            ].filter(Boolean).join(', ')}>
              <Text style={styles.secondary}>{hour.label}</Text>
              <WeatherIcon weather={hour.weather} night={hour.night} size={22} />
              <Text style={styles.heading}>{hour.temperature == null ? '—' : hour.temperature + '°'}</Text>
              {hour.precipitation != null && <View style={styles.stat}>
                <Droplet size={12} color={colors.brand.textSecondary} />
                <Text style={styles.secondary}>{hour.precipitation} %</Text>
              </View>}
            </View>
          ))}
        </ScrollView>
      </>}
      {day?.sunrise && day.sunset && <View style={styles.sun}>
        <View style={styles.stat}><Sunrise size={18} color={colors.brand.text} />
          <Text style={styles.body}>Lever {day.sunrise}</Text></View>
        <View style={styles.stat}><Sunset size={18} color={colors.brand.text} />
          <Text style={styles.body}>Coucher {day.sunset}</Text></View>
      </View>}
      <Text style={styles.secondary}>Prévisions locales fournies par Open-Meteo</Text>
    </>
  );
}

export function HomeWeatherBadge({ conditions, compact, paused, place, dashboard }: Props & {
  compact: boolean; paused: boolean; dashboard?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { light, weather, temperature, running } = conditions;
  const reduced = useReduceMotion(true);
  const motion = useWeatherMotion(running && !open && !paused && !reduced, 2600);
  const night = light === 'night';
  const sunny = weather === 'clear' && !night;
  const iconOnly = compact || temperature == null;
  const label = temperature == null ? weatherSummary(weather) : weatherSummary(weather) + ', ' + temperature + ' °C';
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={'Voir la météo du jour. ' + label}
        onPress={() => setOpen(true)} disabled={paused} style={dashboard ? styles.dashboard : styles.target}>
        <View style={[styles.badge, iconOnly && styles.round]}>
          <Animated.View style={{ transform: sunny
            ? [{ rotate: motion.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] }) }]
            : [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }] }}>
            <WeatherIcon weather={weather} night={night} size={19} />
          </Animated.View>
          {!iconOnly ? <Text style={styles.temperature}>{temperature}°</Text> : null}
        </View>
        {dashboard && <Text style={styles.caption}>Météo locale</Text>}
      </Pressable>
      <TerritoryInfoModal title="Météo du jour" visible={open} onClose={() => setOpen(false)}>
        {open && <WeatherDay conditions={conditions} place={place} />}
      </TerritoryInfoModal>
    </>
  );
}

const styles = StyleSheet.create({
  dashboard: { flex: 1, gap: spacing.sm, alignItems: 'flex-start', justifyContent: 'flex-end', padding: spacing.md },
  caption: { ...typography.label, color: colors.brand.surface },
  target: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  badge: {
    height: 34, borderRadius: 17, backgroundColor: colors.brand.surface,
    paddingHorizontal: 9, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center',
    borderColor: colors.brand.line, borderWidth: StyleSheet.hairlineWidth,
  },
  round: { width: 34, paddingHorizontal: 0 },
  temperature: { ...typography.label, color: colors.brand.text },
  summary: { backgroundColor: colors.brand.page, borderRadius: 18, padding: 14, gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  degrees: { ...typography.h2, color: colors.brand.text },
  heading: { ...typography.h6, color: colors.brand.text, flexShrink: 1 },
  body: { ...typography.bodySmall, color: colors.brand.text, flexShrink: 1 },
  secondary: { ...typography.caption, color: colors.brand.textSecondary },
  hours: { gap: spacing.sm },
  hour: { minWidth: 62, paddingVertical: spacing.sm, alignItems: 'center', gap: 6, backgroundColor: colors.brand.page, borderRadius: 15 },
  sun: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: spacing.sm },
});
