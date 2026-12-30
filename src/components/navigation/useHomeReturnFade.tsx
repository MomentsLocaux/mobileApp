import React, { useCallback, useEffect, useRef } from 'react';
import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { Animated, Easing, StyleSheet } from 'react-native';
import { AppBackground } from '@/components/ui/AppBackground';
import { BrandMark } from '@/components/ui/BrandMark';
import { colors } from '@/constants/theme';

type TabsNavigation = Pick<NavigationProp<ParamListBase>, 'getState' | 'navigate'>;

export const HomeReturnContext = React.createContext<(navigation: TabsNavigation) => void>(
  (navigation) => navigation.navigate('index'),
);

export function useHomeReturnFade(reduceMotion: boolean) {
  const opacity = useRef(new Animated.Value(0)).current;
  const phase = useRef<'idle' | 'covering' | 'covered'>('idle');
  const fallback = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reveal = useCallback(() => {
    if (phase.current !== 'covered') return;
    phase.current = 'idle';
    if (fallback.current) clearTimeout(fallback.current);
    fallback.current = null;
    Animated.timing(opacity, {
      toValue: 0,
      duration: 140,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [opacity]);

  const cover = useCallback(
    (navigateIfStillOnMap: () => boolean) => {
      if (phase.current !== 'idle') return;
      phase.current = 'covering';
      Animated.timing(opacity, {
        toValue: 1,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished || phase.current !== 'covering') return;
        phase.current = 'covered';
        // A superseded navigation may never emit transitionEnd for Home.
        fallback.current = setTimeout(reveal, 500);
        if (!navigateIfStillOnMap()) reveal();
      });
    },
    [opacity, reveal],
  );

  useEffect(
    () => () => {
      phase.current = 'idle';
      if (fallback.current) clearTimeout(fallback.current);
      opacity.stopAnimation();
    },
    [opacity],
  );

  const returnHome = useCallback((navigation: TabsNavigation) => {
    const navigate = () => {
      const state = navigation.getState();
      if (state.routes[state.index]?.name !== 'map') return false;
      navigation.navigate('index');
      return true;
    };
    if (reduceMotion) navigate();
    else cover(navigate);
  }, [cover, reduceMotion]);

  const overlay = (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.cover, { opacity }]}
    >
      <AppBackground />
      <Animated.View
        style={{
          transform: [
            {
              scale: opacity.interpolate({
                inputRange: [0, 1],
                outputRange: [0.88, 1],
              }),
            },
          ],
        }}
      >
        <BrandMark size={148} />
      </Animated.View>
    </Animated.View>
  );

  return { returnHome, reveal, overlay };
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.brand.page,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 130,
  },
});
