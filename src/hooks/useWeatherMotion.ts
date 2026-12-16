import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

export function useWeatherMotion(enabled: boolean, duration: number, repeat = false) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled) return;
    const move = (toValue: number) => Animated.timing(value, {
      toValue, duration, easing: repeat ? Easing.linear : Easing.inOut(Easing.sin),
      useNativeDriver: true, isInteraction: false,
    });
    const loop = Animated.loop(repeat ? move(1) : Animated.sequence([move(1), move(0)]));
    loop.start();
    return () => { loop.stop(); value.setValue(0); };
  }, [duration, enabled, repeat, value]);
  return value;
}
