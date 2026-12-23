import { Tabs } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { TabBarFade } from '@/components/navigation/tab-bar-fade';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

const TABS: { route: string; title: string; symbol: SFSymbol }[] = [
  { route: 'home', title: 'Home', symbol: 'house.fill' },
  { route: 'search', title: 'Search', symbol: 'magnifyingglass' },
  { route: 'library', title: 'Your Library', symbol: 'books.vertical.fill' },
  { route: 'create', title: 'Create', symbol: 'plus' },
];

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
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '500' },
        tabBarBackground: () => <TabBarFade />,
        tabBarStyle: {
          position: 'absolute',
          height: tabBarHeight,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
        },
      }}
    >
      {TABS.map(({ route, title, symbol }) => (
        <Tabs.Screen
          key={route}
          name={route}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <SymbolView
                name={symbol}
                size={24}
                tintColor={color}
                weight={focused ? 'bold' : 'regular'}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
