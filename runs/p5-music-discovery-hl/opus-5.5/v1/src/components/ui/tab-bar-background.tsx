import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { colors } from '@/theme';

const FADE_ABOVE_TAB_BAR = 72;

/**
 * Transparent-to-dark fade that lets content scroll softly under the floating tab bar.
 */
export function TabBarBackground() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(18, 16, 20, 0)', 'rgba(18, 16, 20, 0.82)', colors.tabBarBackground]}
      locations={[0, 0.45, 0.8]}
      style={styles.gradient}
    />
  );
}

const styles = StyleSheet.create({
  gradient: {
    position: 'absolute',
    top: -FADE_ABOVE_TAB_BAR,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
