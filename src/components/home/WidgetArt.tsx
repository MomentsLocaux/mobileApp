import React from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/constants/theme';
import type { Widget } from '@/utils/home-preferences';

// The illustrations are pre-blurred so scrolling never needs a live blur layer.
const artwork: Record<Widget, ImageSourcePropType> = {
  intro: require('../../../assets/images/home/widgets/intro.png'),
  pulse: require('../../../assets/images/home/widgets/pulse.png'),
  memories: require('../../../assets/images/home/widgets/memories.png'),
  now: require('../../../assets/images/home/widgets/now.png'),
  afternoon: require('../../../assets/images/home/widgets/afternoon.png'),
  tonight: require('../../../assets/images/home/widgets/tonight.png'),
  tomorrow: require('../../../assets/images/home/widgets/tomorrow.png'),
  weekend: require('../../../assets/images/home/widgets/weekend.png'),
  lumia: require('../../../assets/images/home/widgets/lumia.png'),
  today: require('../../../assets/images/home/widgets/today.png'),
  free: require('../../../assets/images/home/widgets/free.png'),
  recent: require('../../../assets/images/home/widgets/recent.png'),
  weather: require('../../../assets/images/home/widgets/weather.png'),
  next: require('../../../assets/images/home/widgets/next.png'),
  nearby: require('../../../assets/images/home/widgets/nearby.png'),
  since: require('../../../assets/images/home/widgets/since.png'),
  activity: require('../../../assets/images/home/widgets/activity.png'),
  friends: require('../../../assets/images/home/widgets/friends.png'),
  gem: require('../../../assets/images/home/widgets/gem.png'),
};

type Props = { id: Widget; mode?: 'tile' | 'header' | 'preview' | 'banner' };

export function WidgetArt({ id, mode = 'tile' }: Props) {
  if (mode === 'preview') return <Image accessible={false} source={artwork[id]} style={styles.preview} />;
  const light = mode === 'header';
  const base = light ? colors.brand.page : colors.brand.text;
  const tile = mode === 'tile';
  return (
    <View pointerEvents="none" style={[styles.layer, { backgroundColor: base }]}>
      <Image accessible={false} source={artwork[id]} style={[styles.image, !tile && styles.end]} />
      <LinearGradient
        style={StyleSheet.absoluteFill}
        start={tile ? { x: 0.65, y: 0.12 } : { x: 0, y: 0 }}
        end={tile ? { x: 0.38, y: 1 } : { x: 1, y: 0 }}
        colors={tile ? [base + '00', base + 'a8', base + 'f5'] : [base, base + 'eb', base + (light ? '80' : '22')]}
        locations={[0, tile ? 0.48 : 0.56, 1]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', borderRadius: 16 },
  image: { width: '100%', height: '100%' },
  end: { position: 'absolute', right: 0, width: '65%', maxWidth: 240 },
  preview: { width: 44, height: 44, borderRadius: 13, marginRight: 10 },
});
