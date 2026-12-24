import { Alert, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, spacing } from '@/theme';
import type { ViewerProfile } from '@/types/music';

function showCameraNotice() {
  Alert.alert('Camera search', 'Scanning with the camera is not available in this preview.');
}

export function SearchTopBar({ viewer }: { viewer: ViewerProfile }) {
  return (
    <View style={styles.topBar}>
      <View
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
        accessible
        accessibilityLabel={`Profile ${viewer.displayName}`}
      >
        <Text style={styles.avatarInitial}>{viewer.initial}</Text>
      </View>

      <Text style={styles.heading} accessibilityRole="header">
        Search
      </Text>

      <HapticPressable
        haptic
        style={styles.cameraButton}
        accessibilityLabel="Open camera"
        onPress={showCameraNotice}
      >
        <SymbolView name="camera" size={24} tintColor={colors.textPrimary} />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  avatar: {
    minWidth: 33,
    minHeight: 33,
    aspectRatio: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: colors.onLight,
    fontSize: 14,
    fontWeight: '600',
  },
  heading: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
  },
  cameraButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
