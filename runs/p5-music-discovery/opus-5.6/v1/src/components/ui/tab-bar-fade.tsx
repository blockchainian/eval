import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/** Dark fade behind the tab bar, reaching slightly above it over the content. */
export function TabBarFade() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[
        'rgba(17, 17, 17, 0)',
        'rgba(17, 17, 17, 0.94)',
        'rgba(17, 17, 17, 1)',
      ]}
      locations={[0, 0.32, 0.7]}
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
