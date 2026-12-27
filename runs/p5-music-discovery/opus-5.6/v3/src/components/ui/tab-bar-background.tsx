import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

const FADE_HEIGHT_ABOVE_BAR = 65;

export function TabBarBackground() {
  return (
    <LinearGradient
      colors={[
        'rgba(18, 16, 19, 0)',
        'rgba(18, 16, 19, 0.2)',
        'rgba(18, 16, 19, 0.62)',
        'rgba(18, 16, 19, 0.93)',
        'rgb(18, 16, 19)',
      ]}
      locations={[0, 0.16, 0.34, 0.52, 0.6]}
      pointerEvents="none"
      style={styles.gradient}
    />
  );
}

const styles = StyleSheet.create({
  gradient: {
    position: 'absolute',
    top: -FADE_HEIGHT_ABOVE_BAR,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
