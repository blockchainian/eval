import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  colors,
  TAB_BAR_CONTENT_HEIGHT,
  TAB_BAR_GRADIENT_OVERHANG,
  typography,
} from '@/theme';

export const unstable_settings = {
  initialRouteName: 'search',
};

function TabBarGradientBackground() {
  return (
    <View style={styles.gradientWrapper} pointerEvents="none">
      <LinearGradient
        colors={[
          'rgba(18, 16, 20, 0)',
          'rgba(18, 16, 20, 0.88)',
          'rgba(18, 16, 20, 0.98)',
          colors.tabBarBackground,
        ]}
        locations={[0, 0.32, 0.65, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: styles.label,
        tabBarBackground: TabBarGradientBackground,
        tabBarStyle: {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: TAB_BAR_CONTENT_HEIGHT + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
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
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={24} />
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
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <SymbolView name="plus" tintColor={color} size={24} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  gradientWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: -TAB_BAR_GRADIENT_OVERHANG,
  },
  label: {
    ...typography.tabLabel,
    marginTop: 2,
  },
});
