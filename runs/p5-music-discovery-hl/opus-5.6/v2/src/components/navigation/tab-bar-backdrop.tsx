import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSegments } from 'expo-router';
import { colors } from '@/theme';

/** How far the fade reaches above the tab bar. */
const FADE_HEIGHT = 66;

/** Fades scrolling content into the current screen's background behind the tab bar. */
export function TabBarBackdrop() {
  const segments: string[] = useSegments();
  const screenBackground = segments.includes('artist')
    ? colors.artistBackground
    : colors.background;

  return (
    <LinearGradient
      colors={[`${screenBackground}00`, `${screenBackground}80`, `${screenBackground}F2`, screenBackground]}
      locations={[0, 0.28, 0.48, 0.62]}
      style={styles.fade}
    />
  );
}

const styles = StyleSheet.create({
  fade: {
    ...StyleSheet.absoluteFill,
    top: -FADE_HEIGHT,
  },
});
