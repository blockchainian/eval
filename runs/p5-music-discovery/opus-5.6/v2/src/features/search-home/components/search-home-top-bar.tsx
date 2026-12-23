import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { colors, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

function showCameraAlert() {
  Alert.alert('Camera', 'Scanning codes is not available yet.');
}

export function SearchHomeTopBar({ viewer }: { viewer: ViewerProfile }) {
  return (
    <View style={styles.topBar}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${viewer.displayName}'s avatar`}
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
      >
        <Text maxFontSizeMultiplier={1.3} style={styles.initial}>
          {viewer.initial}
        </Text>
      </View>

      <Text accessibilityRole="header" style={styles.heading}>
        Search
      </Text>

      <IconButton
        symbolName="camera"
        size={24}
        tintColor={colors.textPrimary}
        accessibilityLabel="Open camera"
        onPress={showCameraAlert}
      />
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
  avatar: {
    width: 33,
    height: 33,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16.5,
  },
  initial: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.onLight,
  },
  heading: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
});
