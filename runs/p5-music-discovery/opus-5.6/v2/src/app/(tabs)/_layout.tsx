import { Tabs } from 'expo-router';
import { TabBarBackground } from '@/components/navigation/tab-bar-background';
import {
  CreateTabIcon,
  HomeTabIcon,
  LibraryTabIcon,
  SearchTabIcon,
} from '@/components/navigation/tab-bar-icons';
import { colors, typography } from '@/theme';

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
        tabBarBackground: () => <TabBarBackground />,
        tabBarStyle: {
          position: 'absolute',
          borderTopWidth: 0,
          backgroundColor: 'transparent',
        },
        // Offsets centre the icon 17pt and the label 41pt below the bar's top.
        tabBarIconStyle: { marginTop: -2 },
        tabBarLabelStyle: {
          ...typography.tabLabel,
          lineHeight: 14,
          marginTop: 3,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <HomeTabIcon color={color} />,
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
          tabBarIcon: ({ color }) => <LibraryTabIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => <CreateTabIcon color={color} />,
        }}
      />
    </Tabs>
  );
}
