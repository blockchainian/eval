import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { OverflowButton } from '@/components/ui/overflow-button';
import { SaveButton } from '@/components/ui/save-button';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { useSaveItem } from '@/hooks/use-save-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/show-action-menu';
import { spacing } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export function CatalogResultRow({ result }: { result: SearchResultItem }) {
  const saveItem = useSaveItem();

  function openResultMenu() {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => saveItem.mutate({ itemId: result.id, saved: !result.isSaved }),
      },
      {
        label: 'Go to Artist',
        onSelect: () => router.push(`/search/artist/${result.artistSlug}`),
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <SearchResultRow
        artwork={<Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} />}
        title={result.title}
        subtitle={result.subtitle}
      >
        {result.hasOverflowMenu && (
          <OverflowButton
            accessibilityLabel={`More options for ${result.title}`}
            onPress={openResultMenu}
          />
        )}
        <SaveButton itemId={result.id} itemTitle={result.title} isSaved={result.isSaved} />
      </SearchResultRow>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingLeft: spacing.lg,
    paddingRight: 3,
  },
  cover: {
    width: 48,
    height: 48,
  },
});
