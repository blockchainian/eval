import { LinearGradient } from 'expo-linear-gradient';
import { Tabs, usePathname } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/controls';
import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'search',
};

export default function TabsLayout() {
  const pathname = usePathname();
  const { bottom } = useSafeAreaInsets();
  const background = pathname.startsWith('/search/artist/') ? '#121212' : colors.background;

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: [styles.bar, { height: 53 + bottom }],
        tabBarLabelStyle: styles.label,
        tabBarIconStyle: styles.icon,
        tabBarBackground: () => <LinearGradient colors={[`${background}00`, `${background}EE`, background]} locations={[0, 0.53, 0.76]} style={styles.fade} />,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'house.fill' : 'house'} color={color} size={30} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color }) => (
            <Icon name="magnifyingglass" color={color} size={30} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color }) => (
            <Icon name="books.vertical" color={color} size={30} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <Icon name="plus" color={color} size={31} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0 },
  label: { fontSize: 11, paddingBottom: 1 },
  icon: { marginTop: 3, height: 32 },
  fade: { ...StyleSheet.absoluteFill, top: -58 },
});
