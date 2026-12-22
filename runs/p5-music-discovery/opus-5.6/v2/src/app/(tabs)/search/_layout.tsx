import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { colors } from '@/theme';

// Deep links open above Search Home, so going back never leaves the tab.
export const unstable_settings = {
  anchor: 'index',
};

export default function SearchStackLayout() {
  const isReducedMotion = useReducedMotion();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: isReducedMotion ? 'fade' : 'default',
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
