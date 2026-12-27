import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { colors } from '@/theme';

// Puts Search Home beneath deep-linked results and artist screens.
export const unstable_settings = {
  anchor: 'index',
};

export default function SearchStackLayout() {
  const isReducedMotionEnabled = useReducedMotion();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: isReducedMotionEnabled ? 'fade' : 'default',
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
