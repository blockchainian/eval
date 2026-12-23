import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

/** Fades scrolling content into the canvas behind the tab bar. */
export function TabBarGradient() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(17, 15, 18, 0)', 'rgba(17, 15, 18, 0.94)', '#110F12']}
      locations={[0, 0.36, 1]}
      style={styles.gradient}
    />
  );
}

const styles = StyleSheet.create({
  gradient: {
    position: 'absolute',
    top: -36,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
