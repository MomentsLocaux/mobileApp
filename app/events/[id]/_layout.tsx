import { Stack } from 'expo-router';
import { stackModalOptions } from '@/constants/navigation';
import { colors } from '@/constants/theme';

export default function EventIdLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.brand.page },
        ...stackModalOptions,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="album" />
    </Stack>
  );
}
