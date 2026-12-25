import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { colors } from '@/theme';

export const unstable_settings = { anchor: 'index' };

export default function SearchStackLayout() {
  const reduceMotion = useReducedMotion();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : 'default',
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
