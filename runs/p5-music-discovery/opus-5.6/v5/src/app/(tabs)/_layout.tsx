import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabIcon } from '@/components/navigation/tab-icon';
import { colors, layout, typography } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: typography.tabLabel,
        tabBarStyle: [
          styles.tabBar,
          { height: layout.tabBarHeight + bottom },
        ],
        tabBarBackground: () => <TabBarFade />,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="home" isFocused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="search" isFocused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="library" isFocused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="create" isFocused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

/** Fades scrolling content into the dark surface behind the tab bar. */
function TabBarFade() {
  const isArtistProfile = usePathname().startsWith('/search/artist/');
  const surfaceColor = isArtistProfile
    ? colors.artistBackground
    : colors.background;

  return (
    <LinearGradient
      pointerEvents="none"
      colors={[
        `${surfaceColor}00`,
        `${surfaceColor}B3`,
        `${surfaceColor}F2`,
        surfaceColor,
      ]}
      locations={[0, 0.4, 0.6, 0.8]}
      style={styles.fade}
    />
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    elevation: 0,
  },
  fade: {
    position: 'absolute',
    top: -64,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
