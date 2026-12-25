import { Stack } from 'expo-router';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'index',
};

export default function SearchStackLayout() {
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: prefersReducedMotion ? 'none' : 'default',
      }}
    />
  );
}
