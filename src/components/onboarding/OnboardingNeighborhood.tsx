import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '@/constants/theme';
import type { GeocodeResult } from '@/services/mapbox.service';
import { buildStaticMapUrl } from '@/utils/static-map-url';

type Props = React.PropsWithChildren<{ place: GeocodeResult | null }>;

export function OnboardingNeighborhood({ place, children }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const uri = place && buildStaticMapUrl(place.latitude, place.longitude, {
    width: 360, height: 190, zoom: 12,
  });

  return (
    <View style={styles.panel}>
      {place && (uri && uri !== failedUrl ? (
        <Image
          key={uri}
          source={{ uri }}
          accessibilityLabel={'Carte de ' + place.label}
          style={styles.map}
          resizeMode="contain"
          onError={() => setFailedUrl(uri)}
        />
      ) : (
        <Text style={styles.notice}>Carte indisponible · Ton choix est conservé.</Text>
      ))}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 22,
    backgroundColor: colors.brand.surface,
    shadowColor: colors.brand.text,
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  map: {
    width: '100%', aspectRatio: 360 / 190, backgroundColor: colors.brand.surfaceMuted,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
  },
  notice: { ...typography.caption, color: colors.brand.textSecondary, padding: 14 },
});
