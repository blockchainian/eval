import { Tabs, usePathname } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { LibraryIcon, SearchIcon } from '@/components/ui/tab-icons';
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
          height: 50 + bottom,
        },
        tabBarBackground: () => (
          <LinearGradient
            colors={[`${background}00`, `${background}66`, `${background}CC`, background, background]}
            locations={[0, 0.28, 0.44, 0.62, 1]}
            style={{ position: 'absolute', left: 0, right: 0, top: -64, bottom: 0 }}
          />
        ),
        tabBarIconStyle: { transform: [{ translateY: -1 }] },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '400', transform: [{ translateY: 2 }] },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="house" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: SearchIcon,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: LibraryIcon,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="plus" tintColor={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
