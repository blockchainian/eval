import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { TabBarFade } from '@/components/ui/tab-bar-fade';
import { colors } from '@/theme';

const TAB_ICON_SIZE = 24;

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
        tabBarBackground: () => <TabBarFade />,
        tabBarLabelStyle: { fontSize: 10.5 },
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => (
            <SymbolView name="house.fill" tintColor={color} size={TAB_ICON_SIZE} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={TAB_ICON_SIZE} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name="books.vertical.fill"
              tintColor={color}
              size={TAB_ICON_SIZE}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <SymbolView name="plus" tintColor={color} size={TAB_ICON_SIZE} />
          ),
        }}
      />
    </Tabs>
  );
}
