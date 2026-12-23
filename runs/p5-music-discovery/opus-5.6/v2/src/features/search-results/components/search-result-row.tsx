import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { SaveItemButton } from '@/components/catalog/save-item-button';
import { IconButton } from '@/components/ui/icon-button';
import { openArtistProfile } from '@/features/search-results/open-artist-profile';
import { useToggleSavedItem } from '@/hooks/use-toggle-saved-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export function SearchResultRow({ result }: { result: SearchResultItem }) {
  const toggleSavedItem = useToggleSavedItem();

  function showResultMenu() {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () =>
          toggleSavedItem({ itemId: result.id, isSaved: result.isSaved }),
      },
      {
        label: 'Go to Artist',
        onSelect: () => openArtistProfile(result.artistSlug),
      },
    ]);
  }

  return (
    <View style={styles.row}>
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
        <View style={styles.titles}>
          <Text numberOfLines={1} style={styles.title}>
            {result.title}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {result.subtitle}
          </Text>
        </View>
      </View>

      {result.hasOverflowMenu && (
        <IconButton
          symbolName="ellipsis"
          size={20}
          tintColor={colors.textSecondary}
          accessibilityLabel={`More options for ${result.title}`}
          onPress={showResultMenu}
        />
      )}
      <SaveItemButton
        itemId={result.id}
        itemLabel={result.title}
        isSaved={result.isSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    paddingHorizontal: spacing.lg,
  },
  details: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 3,
    borderCurve: 'continuous',
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
