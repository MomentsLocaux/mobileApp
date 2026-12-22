// Review only: deterministic Reduce Motion. Native animations require device QA.
import { useRef } from 'react';
import { View, ScrollView } from 'react-native';
export default { View, ScrollView };
export const useSharedValue = value => useRef({ value }).current;
export const useAnimatedStyle = callback => callback();
export const cancelAnimation = () => {};
export const withTiming = (value, config, complete) => { if (complete) complete(true); return value; };
export const runOnJS = callback => callback;
export const interpolate = (value, input, output) => value ? output[output.length - 1] : output[0];
export const useReduceMotion = () => true;
export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });
export const DateRangePicker = () => null;
export const Easing = { bezier: () => value => value };

// Drive the actual sheet callbacks with synthetic offsets. This does not emulate native arbitration.
export const GestureHandlerRootView = View;
export const GestureDetector = ({ children }) => children;
export const useAnimatedScrollHandler = callback => {
  window.__scrollOffset = y => callback({ contentOffset: { y } });
  return event => callback(event.nativeEvent);
};
export const Gesture = {
  Native: () => ({}),
  Pan() {
    const pan = {
      enabled(value) { this.active = value; return this; },
      maxPointers() { return this; },
      activeOffsetY() { return this; },
      failOffsetX() { return this; },
      simultaneousWithExternalGesture() { return this; },
      onStart(callback) { this.start = callback; return this; },
      onChange(callback) { this.move = callback; return this; },
      onFinalize(callback) {
        window.__pull = (moves, success) => {
          if (!this.active) return;
          this.start();
          for (const [offset, changeY] of moves) {
            window.__scrollOffset(offset);
            this.move({ changeY });
          }
          callback({ velocityY: 0 }, success);
        };
        return this;
      },
    };
    return pan;
  },
};
