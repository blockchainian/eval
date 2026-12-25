import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import {
  CreateTabIcon,
  HomeTabIcon,
  LibraryTabIcon,
  SearchTabIcon,
} from '@/components/tab-bar/tab-icons';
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
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: [styles.tabBar, { height: tabBarHeight }],
        tabBarBackground: () => (
          <LinearGradient
            colors={['rgba(20,17,21,0.3)', 'rgba(20,17,21,0.9)', colors.tabBarBackground]}
            style={StyleSheet.absoluteFill}
          />
        ),
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: HomeTabIcon }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: SearchTabIcon }} />
      <Tabs.Screen name="library" options={{ title: 'Your Library', tabBarIcon: LibraryTabIcon }} />
      <Tabs.Screen name="create" options={{ title: 'Create', tabBarIcon: CreateTabIcon }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    borderTopWidth: 0,
    backgroundColor: 'transparent',
    elevation: 0,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});
