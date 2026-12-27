import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs, useSegments } from 'expo-router';
import {
  ActiveSearchIcon,
  HomeIcon,
  LibraryIcon,
  PlusIcon,
  SearchIcon,
} from '@/components/ui/icons';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  const tabBarHeight = useTabBarHeight();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarBackground: TabBarFade,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: [styles.tabBar, { height: tabBarHeight }],
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <HomeIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) =>
            focused ? <ActiveSearchIcon color={color} /> : <SearchIcon color={color} />,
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
          tabBarIcon: ({ color }) => <PlusIcon color={color} />,
        }}
      />
    </Tabs>
  );
}

/** Fades the content that scrolls behind the tab bar into the screen background. */
function TabBarFade() {
  const segments: string[] = useSegments();
  const screenBackground = segments.includes('artist')
    ? colors.artistBackground
    : colors.background;

  return (
    <LinearGradient
      pointerEvents="none"
      colors={[`${screenBackground}00`, `${screenBackground}E6`, screenBackground]}
      locations={[0, 0.55, 0.7]}
      style={styles.tabBarFade}
    />
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    borderTopWidth: 0,
    backgroundColor: 'transparent',
    elevation: 0,
  },
  tabBarFade: {
    position: 'absolute',
    top: -64,
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '400',
    letterSpacing: -0.2,
  },
});
