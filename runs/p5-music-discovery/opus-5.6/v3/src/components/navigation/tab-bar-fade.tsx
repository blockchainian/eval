import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/** Dark upward fade that keeps tab labels readable over scrolling content. */
export function TabBarFade() {
  return (
    <LinearGradient
      colors={['rgba(17, 17, 17, 0)', 'rgba(17, 17, 17, 0.88)', '#111111']}
      locations={[0, 0.4, 1]}
      pointerEvents="none"
      style={styles.fade}
    />
  );
}

const styles = StyleSheet.create({
  fade: {
    position: 'absolute',
    top: -28,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
