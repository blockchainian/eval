import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import {
  CreateTabIcon,
  HomeTabIcon,
  LibraryTabIcon,
  SearchTabIcon,
} from '@/components/tab-bar-icons';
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
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: styles.label,
        tabBarStyle: [styles.bar, { height: tabBarHeight }],
        tabBarBackground: () => (
          <LinearGradient
            pointerEvents="none"
            colors={[
              `${colors.background}00`,
              `${colors.background}D9`,
              `${colors.background}FA`,
            ]}
            locations={[0, 0.55, 1]}
            style={styles.scrim}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <HomeTabIcon color={color} isFocused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <SearchTabIcon color={color} isFocused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color, focused }) => (
            <LibraryTabIcon color={color} isFocused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color, focused }) => (
            <CreateTabIcon color={color} isFocused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    paddingTop: 4,
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    elevation: 0,
  },
  scrim: {
    position: 'absolute',
    top: -48,
    right: 0,
    bottom: 0,
    left: 0,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
  },
});
