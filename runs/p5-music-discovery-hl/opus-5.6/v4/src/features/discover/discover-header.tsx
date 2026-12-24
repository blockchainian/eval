import { Alert, StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { colors, radius, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

function showCameraAlert() {
  Alert.alert('Scan a code', 'Point your camera at a code to open it here.');
}

export function DiscoverHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <View style={styles.header}>
      <View
        accessible
        accessibilityLabel={viewer.displayName}
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
      >
        <Text style={styles.initial}>{viewer.initial}</Text>
      </View>

      <Text accessibilityRole="header" style={styles.title}>
        Search
      </Text>

      <HapticPressable
        testID="camera-button"
        accessibilityLabel="Open camera"
        onPress={showCameraAlert}
        style={styles.cameraButton}
      >
        <Icon name="camera" size={24} color={colors.textPrimary} />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: 10,
    marginBottom: 14,
    minHeight: 44,
    paddingLeft: spacing.lg,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    minWidth: 32,
    minHeight: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontSize: 17,
    color: '#000000',
  },
  title: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
