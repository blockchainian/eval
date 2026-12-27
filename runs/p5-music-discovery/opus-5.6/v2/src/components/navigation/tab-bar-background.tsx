import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/theme';

const FADE_ABOVE_BAR = 69;
const FADE_INSIDE_BAR = 23;

/** Scrim that fades scrolled content out before it reaches the tab labels. */
export function TabBarBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[
          `${colors.background}00`,
          `${colors.background}40`,
          `${colors.background}80`,
          `${colors.background}D9`,
          colors.background,
        ]}
        locations={[0.13, 0.35, 0.55, 0.8, 1]}
        pointerEvents="none"
        style={styles.fade}
      />
      <View style={styles.solidFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  fade: {
    position: 'absolute',
    top: -FADE_ABOVE_BAR,
    left: 0,
    right: 0,
    height: FADE_ABOVE_BAR + FADE_INSIDE_BAR,
  },
  solidFill: {
    position: 'absolute',
    top: FADE_INSIDE_BAR,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.background,
  },
});
