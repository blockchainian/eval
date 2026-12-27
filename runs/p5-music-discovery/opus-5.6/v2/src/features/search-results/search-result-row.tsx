import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SaveToggleButton } from '@/components/music/save-toggle-button';
import { IconButton } from '@/components/ui/icon-button';
import { useSavedItemMutation } from '@/hooks/use-music-mutations';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  result: SearchResultItem;
}

export function SearchResultRow({ result }: SearchResultRowProps) {
  const savedItemMutation = useSavedItemMutation();

  const showResultMenu = () => {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () =>
          savedItemMutation.mutate({
            itemId: result.id,
            isSaved: !result.isSaved,
          }),
      },
      {
        label: 'Go to Artist',
        onSelect: () =>
          router.push({
            pathname: '/search/artist/[slug]',
            params: { slug: result.artistSlug },
          }),
      },
    ]);
  };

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
          style={[
            styles.cover,
            result.type === 'playlist' && styles.playlistCover,
          ]}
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
          accessibilityLabel={`More options for ${result.title}`}
          symbolName="ellipsis"
          size={18}
          color={colors.textSecondary}
          onPress={showResultMenu}
        />
      )}
      <SaveToggleButton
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
    // Keeps the two trailing 44pt touch targets from overlapping.
    gap: 26,
    paddingHorizontal: spacing.lg,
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
  playlistCover: {
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  titles: {
    flex: 1,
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
