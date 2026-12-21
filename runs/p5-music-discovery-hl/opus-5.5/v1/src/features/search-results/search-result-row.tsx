import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { SaveToggleButton } from '@/components/music/save-toggle-button';
import { IconButton } from '@/components/ui/icon-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  item: SearchResultItem;
  onToggleSaved: () => void;
  onOpenMenu: () => void;
}

export function SearchResultRow({ item, onToggleSaved, onOpenMenu }: SearchResultRowProps) {
  return (
    <View style={styles.row} testID={`result-row-${item.id}`}>
      <Image
        source={IMAGE_ASSETS[item.imageKey]}
        style={[styles.artwork, item.type === 'profile' && styles.roundArtwork]}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.text} accessible accessibilityLabel={`${item.title}, ${item.subtitle}`}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </View>
      <View style={styles.actions}>
      {item.hasOverflowMenu ? (
        <IconButton
          testID={`more-${item.id}`}
          symbol="ellipsis"
          size={20}
          tintColor={colors.textSecondary}
          accessibilityLabel={`More options for ${item.title}`}
          onPress={onOpenMenu}
        />
      ) : null}
      <SaveToggleButton
        testID={`save-${item.id}`}
        itemTitle={item.title}
        isSaved={item.isSaved}
        onPress={onToggleSaved}
      />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenPadding,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  artwork: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
    borderRadius: radius.xs / 2,
  },
  roundArtwork: {
    borderRadius: layout.rowArtworkSize / 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
