import { Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: 0 },
        tabBarBackground: () => (
          <LinearGradient
            colors={['#14111500', colors.background]}
            style={[StyleSheet.absoluteFill, { top: -64 }]}
            locations={[0, 0.58]}
          />
        ),
        tabBarIconStyle: { marginTop: -3 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '400', marginBottom: -1 },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="house" tintColor={color} size={size + 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="magnifyingglass" weight="semibold" tintColor={color} size={size + 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="books.vertical" tintColor={color} size={size + 3} />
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
