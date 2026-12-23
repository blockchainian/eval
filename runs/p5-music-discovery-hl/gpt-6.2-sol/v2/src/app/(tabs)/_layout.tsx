import { Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme';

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
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          position: 'absolute', height: 58 + bottom, borderTopWidth: 0,
          backgroundColor: 'transparent', paddingTop: 4,
        },
        tabBarLabelStyle: { fontSize: 11 },
        tabBarBackground: () => (
          <LinearGradient
            colors={['rgba(20, 17, 21, 0)', 'rgba(20, 17, 21, 0.94)', colors.background]}
            locations={[0, 0.46, 1]}
            style={styles.tabShade}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="house" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Your Library',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="books.vertical" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="plus" tintColor={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabShade: { position: 'absolute', left: 0, right: 0, bottom: 0, top: -36 },
});
