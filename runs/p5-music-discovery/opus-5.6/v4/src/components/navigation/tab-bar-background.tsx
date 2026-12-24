import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { TAB_BAR_FADE_HEIGHT } from '@/components/navigation/tab-bar-metrics';
import { colors } from '@/theme';

export function TabBarBackground() {
  return (
    <LinearGradient
      colors={[
        colors.tabBarBackgroundTransparent,
        'rgba(17, 17, 17, 0.92)',
        colors.tabBarBackground,
      ]}
      locations={[0, 0.38, 1]}
      pointerEvents="none"
      style={styles.fade}
    />
  );
}

const styles = StyleSheet.create({
  fade: {
    position: 'absolute',
    top: -TAB_BAR_FADE_HEIGHT,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
