import { Stack } from 'expo-router';
import { colors } from '@/theme';
import { useReducedMotion } from 'react-native-reanimated';

export const unstable_settings = { initialRouteName: 'index' };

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
