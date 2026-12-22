import { StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';

// The shadow collapses on contact without changing the layout of neighbouring buttons.
export const homeAction = StyleSheet.create({
  raised: {
    shadowColor: colors.brand.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  pressed: {
    shadowOpacity: 0,
    elevation: 0,
    transform: [{ translateY: 2 }],
    opacity: 0.85,
  },
});
