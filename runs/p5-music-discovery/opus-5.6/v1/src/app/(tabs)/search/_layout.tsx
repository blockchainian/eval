import { Stack } from 'expo-router';
import { colors } from '@/theme';

// Keeps Search Home beneath results and artist screens opened by deep link.
export const unstable_settings = {
  anchor: 'index',
};

export default function SearchStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
