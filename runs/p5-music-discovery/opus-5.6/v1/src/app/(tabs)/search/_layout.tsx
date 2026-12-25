import { Stack } from 'expo-router';
import { colors } from '@/theme';

/** Deep links to results or an artist still have Search below them to go back to. */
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
