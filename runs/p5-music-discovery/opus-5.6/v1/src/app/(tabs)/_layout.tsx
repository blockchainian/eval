import { Tabs } from 'expo-router/js-tabs';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabBarBackground } from '@/components/navigation/tab-bar-background';
import { TAB_BAR_CONTENT_HEIGHT } from '@/components/navigation/tab-bar-metrics';
import { colors } from '@/theme';

const TAB_ICON_SIZE = 24;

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
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarBackground: () => <TabBarBackground />,
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '500' },
        tabBarStyle: {
          position: 'absolute',
          height: TAB_BAR_CONTENT_HEIGHT + bottom,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name={focused ? 'house.fill' : 'house'}
              tintColor={color}
              size={TAB_ICON_SIZE}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name="magnifyingglass"
              weight={focused ? 'bold' : 'regular'}
              tintColor={color}
              size={TAB_ICON_SIZE}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name={focused ? 'books.vertical.fill' : 'books.vertical'}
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
