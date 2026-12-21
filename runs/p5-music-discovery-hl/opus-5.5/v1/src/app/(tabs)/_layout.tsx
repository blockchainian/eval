import { StyleSheet, type ColorValue } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

const TAB_BAR_FADE_HEIGHT = 36;

function TabBarBackground() {
  return (
    <LinearGradient
      colors={['rgba(20, 17, 21, 0)', 'rgba(20, 17, 21, 0.8)', colors.background]}
      locations={[0, 0.3, 0.55]}
      style={styles.background}
      pointerEvents="none"
    />
  );
}

function renderIcon(name: SymbolViewProps['name']) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return (
      <SymbolView
        name={name}
        tintColor={color}
        size={26}
        weight={focused ? 'bold' : 'regular'}
      />
    );
  }

  return TabIcon;
}

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarBackground: TabBarBackground,
        tabBarLabelStyle: styles.label,
        tabBarStyle: styles.bar,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{ title: 'Home', tabBarIcon: renderIcon('house') }}
      />
      <Tabs.Screen
        name="search"
        options={{ title: 'Search', tabBarIcon: renderIcon('magnifyingglass') }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: renderIcon('books.vertical'),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{ title: 'Create', tabBarIcon: renderIcon('plus') }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    elevation: 0,
  },
  background: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: -TAB_BAR_FADE_HEIGHT,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
  },
});
