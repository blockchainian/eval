import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabBarBackdrop } from '@/components/navigation/tab-bar-backdrop';
import { Icon } from '@/components/ui/icon';
import { colors, layout } from '@/theme';

const TAB_ICON_SIZE = 22;

function getTabColor(isFocused: boolean): string {
  return isFocused ? colors.textPrimary : colors.textSecondary;
}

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
        tabBarActiveTintColor: getTabColor(true),
        tabBarInactiveTintColor: getTabColor(false),
        tabBarBackground: () => <TabBarBackdrop />,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '400', letterSpacing: -0.1, marginTop: 3 },
        tabBarIconStyle: { marginTop: -2 },
        tabBarStyle: {
          position: 'absolute',
          height: layout.tabBarHeight + bottom,
          borderTopWidth: 0,
          backgroundColor: 'transparent',
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => <Icon name="home" size={TAB_ICON_SIZE} color={getTabColor(focused)} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ focused }) => (
            <Icon
              name={focused ? 'search-active' : 'search'}
              size={TAB_ICON_SIZE}
              color={getTabColor(focused)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ focused }) => <Icon name="library" size={TAB_ICON_SIZE} color={getTabColor(focused)} />,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ focused }) => <Icon name="create" size={TAB_ICON_SIZE} color={getTabColor(focused)} />,
        }}
      />
    </Tabs>
  );
}
