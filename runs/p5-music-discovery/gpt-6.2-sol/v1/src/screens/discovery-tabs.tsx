import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_CONTROLS_HEIGHT, TAB_FADE_HEIGHT } from '@/hooks/use-tab-clearance';
import { colors } from '@/theme';

function TabBarFade() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(18, 16, 20, 0)', colors.tabBarBackground, colors.tabBarBackground]}
      locations={[0, 0.58, 1]}
      style={styles.fade}
    />
  );
}

export default function DiscoveryTabs() {
  const { bottom } = useSafeAreaInsets();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: styles.label,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: [styles.bar, { height: TAB_CONTROLS_HEIGHT + bottom }],
        tabBarBackground: TabBarFade,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name={focused ? 'house.fill' : 'house'} tintColor={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={24} weight={focused ? 'bold' : 'regular'} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color }) => (
            <SymbolView name="books.vertical" tintColor={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <SymbolView name="plus" tintColor={color} size={24} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    backgroundColor: 'transparent',
    borderTopWidth: 0,
  },
  fade: {
    ...StyleSheet.absoluteFill,
    top: -TAB_FADE_HEIGHT,
  },
  label: { fontSize: 10 },
});
