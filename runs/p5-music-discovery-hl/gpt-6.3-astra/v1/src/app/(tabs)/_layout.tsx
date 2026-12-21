import { LinearGradient } from 'expo-linear-gradient';
import { Tabs, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  const background = usePathname().startsWith('/search/artist/') ? '#111111' : colors.background;

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          height: bottom + 52,
          paddingTop: 4,
          shadowOpacity: 0,
        },
        tabBarBackground: () => (
          <LinearGradient
            pointerEvents="none"
            colors={[`${background}00`, `${background}d9`, background]}
            locations={[0, 0.45, 0.66]}
            style={{ flex: 1, marginTop: -58 }}
          />
        ),
        tabBarIconStyle: { transform: [{ translateY: -3 }] },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '400' },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="house" tintColor={color} size={size + 2} weight="medium" />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={size + 2} weight="medium" />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="books.vertical" tintColor={color} size={size + 2} weight="medium" />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="plus" tintColor={color} size={size + 2} />
          ),
        }}
      />
    </Tabs>
  );
}
