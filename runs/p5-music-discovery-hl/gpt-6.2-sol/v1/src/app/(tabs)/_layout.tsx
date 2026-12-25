import { Tabs, usePathname } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { StyleSheet } from 'react-native';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  const pathname = usePathname();
  const background = pathname.startsWith('/search/artist/') ? '#111111' : colors.background;

  return (
    <Tabs
      backBehavior="initialRoute"
      screenListeners={{ tabPress: () => void Haptics.selectionAsync().catch(() => {}) }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '400', marginBottom: 1 },
        tabBarBackground: () => (
          <LinearGradient
            colors={[`${background}00`, `${background}E8`, background]}
            locations={[0, 0.54, 0.76]}
            style={styles.shade}
          />
        ),
        tabBarStyle: {
          position: 'absolute',
          borderTopWidth: 0,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name={focused ? 'house.fill' : 'house'} tintColor={color} size={28} weight="semibold" />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={29} weight={focused ? 'bold' : 'regular'} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name={focused ? 'books.vertical.fill' : 'books.vertical'} tintColor={color} size={28} weight="semibold" />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <SymbolView name="plus" tintColor={color} size={30} weight="regular" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0, top: -42, bottom: 0 },
});
