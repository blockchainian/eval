import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs, useSegments } from 'expo-router';
import { Icon } from '@/components/ui/icon';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

/** The bar is see-through: content fades out behind it, starting above its top edge. */
function TabBarFade() {
  const segments: string[] = useSegments();
  const screenColor = segments.includes('artist') ? colors.profileBackground : colors.background;

  return (
    <LinearGradient
      colors={[
        `${screenColor}00`,
        `${screenColor}4D`,
        `${screenColor}CF`,
        `${screenColor}F2`,
        screenColor,
      ]}
      locations={[0, 0.3, 0.5, 0.62, 0.72]}
      style={styles.fade}
    />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: styles.tabBar,
        tabBarIconStyle: styles.tabIcon,
        tabBarLabelStyle: styles.tabLabel,
        tabBarBackground: () => <TabBarFade />,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <Icon name="home" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'search-active' : 'search'} color={color} size={24} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color }) => <Icon name="library" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => <Icon name="create" color={color} size={24} />,
        }}
      />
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
    top: -84,
    right: 0,
    bottom: 0,
    left: 0,
  },
  tabIcon: {
    marginTop: -2,
  },
  tabLabel: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: '400',
  },
});
