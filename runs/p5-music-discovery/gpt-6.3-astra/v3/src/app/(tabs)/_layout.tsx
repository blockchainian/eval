import { LinearGradient } from 'expo-linear-gradient';
import { Tabs, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  const isArtist = usePathname().startsWith('/search/artist/');
  const background = isArtist ? '#111111' : colors.background;

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: 0 },
        tabBarIconStyle: { transform: [{ translateY: -2 }] },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500', marginBottom: -1 },
        tabBarBackground: () => (
          <LinearGradient
            colors={[`${background}00`, `${background}e6`, background]}
            locations={[0, 0.45, 0.72]}
            style={{ position: 'absolute', top: -64, bottom: 0, left: 0, right: 0 }}
          />
        ),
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
          tabBarIcon: ({ color }) => (
            <View style={{ width: 22, height: 22 }}>
              <View style={{ width: 19, height: 19, borderRadius: 10, borderWidth: 2, borderColor: color, padding: 2 }}>
                <View style={{ flex: 1, borderRadius: 6, backgroundColor: color }} />
              </View>
              <View style={{ position: 'absolute', left: 15, top: 18, width: 8, height: 2, backgroundColor: color, transform: [{ rotate: '45deg' }] }} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="books.vertical" tintColor={color} size={size + 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="plus" tintColor={color} size={size + 3} />
          ),
        }}
      />
    </Tabs>
  );
}
