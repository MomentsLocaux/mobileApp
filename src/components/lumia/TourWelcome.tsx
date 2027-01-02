import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { BrandMark } from '@/components/ui/BrandMark';
import { getCategoryColor } from '@/constants/categories';
import { CATEGORY_VISUAL_SLUGS, getCategoryLucideIcon } from '@/constants/category-visuals';
import { LUMIA_TOUR_LOCAL } from '@/constants/lumia';
import { colors, typography } from '@/constants/theme';

export const WELCOME_MS = 2600;

export function TourOrbit({ portrait, still, size }: { portrait?: boolean; still: boolean; size: number }) {
  const [time] = useState(() => new Animated.Value(still ? 1550 : 0));
  useEffect(() => {
    time.setValue(still ? 1550 : 0);
    if (still) return;
    const animation = Animated.timing(time, {
      toValue: portrait ? 1900 : WELCOME_MS, duration: portrait ? 1900 : WELCOME_MS,
      easing: Easing.linear, useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [time, portrait, still]);
  const appear = time.interpolate({ inputRange: [0, 620, 810], outputRange: [.1, 1.06, 1], extrapolate: 'clamp' });
  return (
    <View style={[styles.center, { width: size, height: size }]} accessible={false}>
      {[.52, .76, .99].map((fraction, index) => {
        const diameter = size * fraction;
        return <Animated.View key={index} style={[styles.ring, { width: diameter, height: diameter,
          borderRadius: diameter / 2, transform: [{ scale: appear }] }]} />;
      })}
      <Animated.View style={[styles.center, styles.orbit, {
        transform: [{ rotate: time.interpolate({ inputRange: [0, WELCOME_MS], outputRange: ['-36deg', '12deg'] }) }],
      }]}>
        {CATEGORY_VISUAL_SLUGS.slice(0, 6).map((slug, index) => {
          const Icon = getCategoryLucideIcon(slug);
          const angle = index * Math.PI / 3;
          const progress = time.interpolate({ inputRange: [180 + index * 100, 860 + index * 100, 2070, 2510],
            outputRange: [0, 1, 1, 0], extrapolate: 'clamp' });
          return <Animated.View key={slug} style={[styles.center, styles.icon, {
            opacity: progress, transform: [
              { translateX: Animated.multiply(progress, Math.cos(angle) * size * .39) },
              { translateY: Animated.multiply(progress, Math.sin(angle) * size * .39) },
              { scale: Animated.multiply(progress, size / 330) },
            ],
          }]}><Icon size={24} color={getCategoryColor(slug)} /></Animated.View>;
        })}
      </Animated.View>
      <Animated.View style={[styles.center, styles.mark, { width: size * .42, height: size * .42,
        borderRadius: size * .21, transform: [{ scale: appear }] }]}>
        {portrait ? <Image source={LUMIA_TOUR_LOCAL} style={styles.portrait} /> : <BrandMark size={size * .27} />}
      </Animated.View>
    </View>
  );
}

export function TourWelcome({ size, city, name }: { size: number; city?: string; name?: string }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center, styles.welcome]} accessibilityLiveRegion="polite">
      <TourOrbit size={size} still={false} />
      <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
        {city ? city + ' t’attend !' : 'Tes envies prennent vie'}
      </Text>
      <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit>
        {name ? 'Bienvenue, ' + name + ' !' : 'Bienvenue chez toi !'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  welcome: { backgroundColor: colors.brand.page, paddingHorizontal: 20 },
  orbit: { ...StyleSheet.absoluteFillObject },
  ring: { position: 'absolute', borderColor: colors.brand.secondary, opacity: .3, borderWidth: 1 },
  icon: { position: 'absolute', width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand.surface },
  mark: { backgroundColor: colors.brand.surface, shadowColor: colors.brand.secondary, shadowOpacity: .4, shadowRadius: 36 },
  portrait: { width: '100%', height: '100%', borderRadius: 100 },
  title: { ...typography.h2, color: colors.brand.text, marginTop: 26, textAlign: 'center' },
  subtitle: { ...typography.h5, color: colors.brand.forest, marginTop: 8 },
});
