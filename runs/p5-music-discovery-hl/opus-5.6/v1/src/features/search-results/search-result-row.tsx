import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SaveButton } from '@/components/catalog/save-button';
import { IconButton } from '@/components/ui/icon-button';
import { useSetItemSaved } from '@/hooks/use-set-item-saved';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/show-action-menu';
import { colors, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  result: SearchResultItem;
  onGoToArtist: () => void;
}

export function SearchResultRow({
  result,
  onGoToArtist,
}: SearchResultRowProps) {
  const setItemSaved = useSetItemSaved();

  function openResultMenu() {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () =>
          setItemSaved({ itemId: result.id, isSaved: !result.isSaved }),
      },
      { label: 'Go to Artist', onSelect: onGoToArtist },
    ]);
  }

  return (
    <View testID={`search-result-${result.id}`} style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${result.title}, ${result.subtitle}`}
        style={styles.details}
      >
        <Image
          source={IMAGE_ASSETS[result.imageKey]}
          contentFit="cover"
          style={styles.cover}
        />

        <View style={styles.text}>
          <Text numberOfLines={1} style={styles.title}>
            {result.title}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {result.subtitle}
          </Text>
        </View>
      </View>

      {result.hasOverflowMenu ? (
        <IconButton
          testID={`overflow-button-${result.id}`}
          accessibilityLabel={`More options for ${result.title}`}
          symbolName="ellipsis"
          symbolSize={18}
          tintColor={colors.textSecondary}
          onPress={openResultMenu}
          style={styles.overflowButton}
        />
      ) : null}

      <SaveButton
        itemId={result.id}
        itemTitle={result.title}
        isSaved={result.isSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: 3,
    paddingVertical: spacing.sm,
  },
  details: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cover: {
    width: 48,
    height: 48,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  overflowButton: {
    marginRight: -3,
  },
});
