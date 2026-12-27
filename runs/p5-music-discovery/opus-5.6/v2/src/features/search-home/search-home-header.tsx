import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

export interface SearchHomeHeaderProps {
  viewer: ViewerProfile;
}

export function SearchHomeHeader({ viewer }: SearchHomeHeaderProps) {
  return (
    <View style={styles.header}>
      <View
        accessible
        accessibilityLabel={viewer.displayName}
        accessibilityRole="image"
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
      >
        <Text maxFontSizeMultiplier={1.4} style={styles.avatarInitial}>
          {viewer.initial}
        </Text>
      </View>

      <Text accessibilityRole="header" style={styles.title}>
        Search
      </Text>

      <IconButton
        accessibilityLabel="Search with camera"
        color={colors.textPrimary}
        onPress={showCameraSearchAlert}
        size={24}
        style={styles.cameraButton}
        symbolName="camera"
      />
    </View>
  );
}

function showCameraSearchAlert() {
  Alert.alert('Search with camera', 'Scan a code to find it in Search.');
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  avatarInitial: {
    fontSize: 17,
    color: colors.textOnLight,
  },
  title: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
  cameraButton: {
    marginRight: spacing.sm,
  },
});
