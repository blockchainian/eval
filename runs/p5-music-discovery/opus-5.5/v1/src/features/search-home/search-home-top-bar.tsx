import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { playSelectionHaptic } from '@/lib/haptics';
import { colors, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

export interface SearchHomeTopBarProps {
  viewer: ViewerProfile | undefined;
}

function openCameraSearch(): void {
  playSelectionHaptic();
  Alert.alert('Search with camera', 'Scan a code to jump straight to music.', [
    { text: 'Not now', style: 'cancel' },
  ]);
}

export function SearchHomeTopBar({ viewer }: SearchHomeTopBarProps) {
  return (
    <View style={styles.bar}>
      <View
        style={[styles.avatar, viewer && { backgroundColor: viewer.avatarBgColor }]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={viewer ? `Profile, ${viewer.displayName}` : 'Profile'}
      >
        {viewer ? (
          <Text style={styles.avatarInitial} allowFontScaling={false}>
            {viewer.initial}
          </Text>
        ) : null}
      </View>
      <Text style={styles.heading} accessibilityRole="header">
        Search
      </Text>
      <IconButton
        symbol="camera"
        accessibilityLabel="Search with camera"
        onPress={openCameraSearch}
        size={24}
      />
    </View>
  );
}

const AVATAR_SIZE = 33;

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textInverse,
  },
  heading: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
});
