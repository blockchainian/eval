import { Tabs } from 'expo-router';
import { LineIcon } from '@/components/ui/line-icon';
import { TabBarBackground } from '@/components/ui/tab-bar-background';
import { useTabBarHeight } from '@/components/ui/tab-bar-metrics';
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
        tabBarStyle: {
          position: 'absolute',
          height: tabBarHeight,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
        },
        tabBarBackground: () => <TabBarBackground />,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '400',
          letterSpacing: -0.2,
          marginTop: 3,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => (
            <LineIcon name="home" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <LineIcon name={focused ? 'searchActive' : 'search'} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color }) => (
            <LineIcon name="library" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <LineIcon name="create" color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
