import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { colors } from '@/theme';

export default function SearchStackLayout() {
  const reducedMotion = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reducedMotion ? 'none' : 'default',
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
