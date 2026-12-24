import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SaveButton } from '@/components/music/save-button';
import { IconButton } from '@/components/ui/icon-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  result: SearchResultItem;
  onOpenMenu: () => void;
  onToggleSave: () => void;
}

export function SearchResultRow({
  result,
  onOpenMenu,
  onToggleSave,
}: SearchResultRowProps) {
  return (
    <View testID={`search-result-${result.id}`} style={styles.row}>
      <Image
        source={IMAGE_ASSETS[result.imageKey]}
        contentFit="cover"
        style={[styles.cover, result.type === 'profile' && styles.profileCover]}
      />

      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.title}>
          {result.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {result.subtitle}
        </Text>
      </View>

      <View style={styles.actions}>
        {result.hasOverflowMenu ? (
          <IconButton
            symbolName="ellipsis"
            iconSize={18}
            tintColor={colors.textSecondary}
            accessibilityLabel={`More options for ${result.title}`}
            onPress={onOpenMenu}
          />
        ) : null}
        <SaveButton
          testID={`save-${result.id}`}
          title={result.title}
          isSaved={result.isSaved}
          onToggleSave={onToggleSave}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  profileCover: {
    borderRadius: 24,
  },
  details: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
  },
});
