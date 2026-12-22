import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { colors, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

interface SearchHomeHeaderProps {
  viewer: ViewerProfile;
}

function showCameraAlert(): void {
  Alert.alert('Search with camera', 'Scan a code to open it in Search.');
}

export function SearchHomeHeader({ viewer }: SearchHomeHeaderProps) {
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

      <IconButton
        icon="camera"
        iconSize={25}
        color={colors.textPrimary}
        accessibilityLabel="Search with camera"
        onPress={showCameraAlert}
        style={styles.cameraButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 3,
  },
  avatar: {
    minWidth: 32,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  initial: {
    fontSize: 18,
    color: colors.textOnLight,
  },
  title: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
  cameraButton: {
    marginVertical: -6,
    marginRight: -2,
  },
});
