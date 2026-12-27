import { Tabs, usePathname } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { View, type ColorValue } from 'react-native';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const isArtist = usePathname().startsWith('/search/artist/');
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { transform: [{ translateY: 3 }], fontSize: 11, fontWeight: '400' },
        tabBarStyle: {
          position: 'absolute',
          height: 51 + insets.bottom,
          borderTopWidth: 0,
          backgroundColor: 'transparent',
        },
        tabBarBackground: () => (
          <LinearGradient
            style={{ position: 'absolute', top: -60, left: 0, right: 0, bottom: 0 }}
            colors={isArtist ? ['#11111100', '#111111FA', '#111111'] : ['#14111500', '#141115F2', '#141115']}
            locations={[0, 0.53, 0.75]}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name={focused ? 'house.fill' : 'house'} tintColor={color} size={26} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color }) => (
            <SymbolView name="magnifyingglass" weight="bold" tintColor={color} size={26} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color }) => <LibraryIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <SymbolView name="plus" tintColor={color} size={28} />
          ),
        }}
      />
    </Tabs>
  );
}

function LibraryIcon({ color }: { color: ColorValue }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4, height: 20 }}>
      <View style={{ width: 2, backgroundColor: color }} />
      <View style={{ width: 2, backgroundColor: color }} />
      <View style={{ width: 8, borderWidth: 2, borderColor: color, transform: [{ skewY: '15deg' }] }} />
    </View>
  );
}
