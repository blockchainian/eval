import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/theme';

const FADE_HEIGHT = 88;
const FADE_OVERLAP = 22;

/** Fades scroll content out behind the borderless tab bar. */
export function TabBarFade() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[colors.backgroundTransparent, colors.background]}
        style={styles.fade}
      />
      <View style={styles.solid} />
    </View>
  );
}

const styles = StyleSheet.create({
  fade: {
    position: 'absolute',
    top: FADE_OVERLAP - FADE_HEIGHT,
    right: 0,
    left: 0,
    height: FADE_HEIGHT,
  },
  solid: {
    position: 'absolute',
    top: FADE_OVERLAP,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.background,
  },
});
