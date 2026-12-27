import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { TabBarIcon, type TabBarIconName } from '@/components/tab-bar-icon';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

const TAB_ROUTES: { name: TabBarIconName; title: string }[] = [
  { name: 'home', title: 'Home' },
  { name: 'search', title: 'Search' },
  { name: 'library', title: 'Your Library' },
  { name: 'create', title: 'Create' },
];

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: styles.tabBar,
        tabBarBackground: () => (
          <LinearGradient
            colors={[
              `${colors.background}00`,
              `${colors.background}CC`,
              colors.background,
            ]}
            locations={[0, 0.5, 1]}
            style={styles.tabBarFade}
          />
        ),
      }}
    >
      {TAB_ROUTES.map(({ name, title }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon iconName={name} color={color} isFocused={focused} />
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
  },
  tabBarFade: {
    position: 'absolute',
    top: -40,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
