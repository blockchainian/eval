import { Alert, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, spacing } from '@/theme';
import type { ViewerProfile } from '@/types/music';

function showCameraSearchAlert() {
  Alert.alert('Camera search', 'Scanning with the camera is not available yet.');
}

export function SearchHomeHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <View style={styles.header}>
      <View
        accessible
        accessibilityLabel={`Profile, ${viewer.displayName}`}
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
      >
        <Text style={styles.avatarInitial}>{viewer.initial}</Text>
      </View>

      <Text accessibilityRole="header" style={styles.title}>
        Search
      </Text>

      <HapticPressable
        accessibilityLabel="Search with camera"
        onPress={showCameraSearchAlert}
        style={styles.cameraButton}
      >
        <SymbolView name="camera" tintColor={colors.textPrimary} size={26} />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: spacing.sm,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: colors.onAccent,
    fontSize: 16,
    fontWeight: '500',
  },
  title: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  cameraButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -2,
  },
});
