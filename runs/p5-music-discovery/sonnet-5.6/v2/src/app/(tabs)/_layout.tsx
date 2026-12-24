import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

const TAB_ICON_SIZE = 24;

const TABS = [
  { name: 'home', title: 'Home', icon: 'house.fill' },
  { name: 'search', title: 'Search', icon: 'magnifyingglass' },
  { name: 'library', title: 'Your Library', icon: 'books.vertical.fill' },
  { name: 'create', title: 'Create', icon: 'plus' },
] as const satisfies readonly {
  name: string;
  title: string;
  icon: SymbolViewProps['name'];
}[];

export default function TabsLayout() {
  const tabBarHeight = useTabBarHeight();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: styles.label,
        tabBarStyle: [styles.tabBar, { height: tabBarHeight }],
        tabBarBackground: () => (
          <View style={StyleSheet.absoluteFill}>
            <LinearGradient
              colors={['rgba(18, 16, 20, 0)', 'rgba(18, 16, 20, 0.94)', colors.tabBarBackground]}
              locations={[0, 0.3, 0.55]}
              style={styles.fade}
            />
          </View>
        ),
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color }) => (
              <SymbolView name={tab.icon} tintColor={color} size={TAB_ICON_SIZE} />
            ),
          }}
        />
      ))}
    </Tabs>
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
    top: -24,
    right: 0,
    bottom: 0,
    left: 0,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '500',
  },
});
