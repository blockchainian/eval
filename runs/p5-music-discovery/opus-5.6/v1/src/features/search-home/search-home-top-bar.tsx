import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { ViewerAvatar } from '@/features/search-home/viewer-avatar';
import { colors, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

const CAMERA_ICON_SIZE = 24;
const CAMERA_TOUCH_TARGET_SIZE = 44;

export interface SearchHomeTopBarProps {
  viewer?: ViewerProfile;
}

function showCameraAlert() {
  Alert.alert('Scan a code', 'Point your camera at a code to open it.');
}

export function SearchHomeTopBar({ viewer }: SearchHomeTopBarProps) {
  return (
    <View style={styles.topBar}>
      {viewer ? <ViewerAvatar viewer={viewer} /> : null}

      <Text accessibilityRole="header" style={styles.heading}>
        Search
      </Text>

      <View style={styles.cameraButton}>
        <IconButton
          symbolName="camera"
          accessibilityLabel="Open camera"
          iconSize={CAMERA_ICON_SIZE}
          onPress={showCameraAlert}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heading: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
  // Aligns the icon, not its touch target, with the page edge.
  cameraButton: {
    marginRight: (CAMERA_ICON_SIZE - CAMERA_TOUCH_TARGET_SIZE) / 2,
  },
});
