import { StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

export interface SearchHomeHeaderProps {
  viewer: ViewerProfile | undefined;
  onPressCamera: () => void;
}

export function SearchHomeHeader({
  viewer,
  onPressCamera,
}: SearchHomeHeaderProps) {
  return (
    <View style={styles.header}>
      <View
        accessible={viewer !== undefined}
        accessibilityRole="image"
        accessibilityLabel={viewer?.displayName}
        style={[styles.avatar, { backgroundColor: viewer?.avatarBgColor }]}
      >
        <Text style={styles.initial}>{viewer?.initial}</Text>
      </View>

      <Text accessibilityRole="header" style={styles.title}>
        Search
      </Text>

      <IconButton
        testID="camera-button"
        accessibilityLabel="Scan with camera"
        symbolName="camera"
        symbolSize={29}
        tintColor={colors.textPrimary}
        onPress={onPressCamera}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: 10,
    paddingBottom: 14,
    paddingLeft: spacing.lg,
    paddingRight: 13,
  },
  avatar: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  initial: {
    fontSize: 18,
    color: colors.onLight,
  },
  title: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
});
