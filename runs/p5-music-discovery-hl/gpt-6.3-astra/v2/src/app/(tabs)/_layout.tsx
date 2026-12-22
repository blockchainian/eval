import { Tabs, usePathname } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';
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
          height: bottom + 50,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '400', top: 2 },
        tabBarBackground: () => (
          <LinearGradient
            pointerEvents="none"
            colors={[`${background}00`, `${background}ed`, background]}
            locations={[0, 0.55, 0.7]}
            style={{ position: 'absolute', top: -60, bottom: 0, left: 0, right: 0 }}
          />
        ),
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
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={size} weight="bold" />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color }) => (
            <View style={{ flexDirection: 'row', gap: 4, height: 20 }}>
              <View style={{ width: 2, backgroundColor: color }} />
              <View style={{ width: 2, backgroundColor: color }} />
              <View style={{ width: 8, borderColor: color, borderWidth: 2, borderRadius: 1 }} />
            </View>
          ),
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
