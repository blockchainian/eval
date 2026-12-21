import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { colors, sizes, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

export interface SearchHomeHeaderProps {
  viewer: ViewerProfile;
}

function openCameraSearch() {
  Alert.alert(
    'Search with your camera',
    'Point your camera at a code or cover art to find it.',
    [{ text: 'Not now', style: 'cancel' }],
  );
}

export function SearchHomeHeader({ viewer }: SearchHomeHeaderProps) {
  return (
    <View style={styles.row}>
      <View
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Profile, ${viewer.displayName}`}
      >
        <Text style={styles.initial} allowFontScaling={false}>
          {viewer.initial}
        </Text>
      </View>
      <Text style={styles.title} accessibilityRole="header">
        Search
      </Text>
      <IconButton
        symbol="camera"
        size={28}
        accessibilityLabel="Search with camera"
        onPress={openCameraSearch}
        style={styles.camera}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
  },
  avatar: {
    width: sizes.avatarSmall,
    height: sizes.avatarSmall,
    borderRadius: sizes.avatarSmall / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontSize: 17,
    fontWeight: '500',
    color: colors.searchBarText,
  },
  title: {
    ...typography.screenTitle,
    fontSize: 24,
    color: colors.textPrimary,
    flex: 1,
  },
  camera: {
    marginRight: -spacing.xxs,
  },
});
