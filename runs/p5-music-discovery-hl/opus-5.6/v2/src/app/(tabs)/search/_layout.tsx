import { Stack } from 'expo-router';
import { colors } from '@/theme';

// Deep links into results or an artist keep Search Home underneath to go back to.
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
