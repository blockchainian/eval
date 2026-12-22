import { Tabs } from 'expo-router';
import { MusicTabBar } from '@/components/ui/music-tab-bar';
import { colors } from '@/theme';

export const unstable_settings = {
  initialRouteName: 'search',
};

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <MusicTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="library" options={{ title: 'Your Library' }} />
      <Tabs.Screen name="create" options={{ title: 'Create' }} />
    </Tabs>
  );
}
