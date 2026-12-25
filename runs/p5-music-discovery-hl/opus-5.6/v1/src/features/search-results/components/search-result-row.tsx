import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { OverflowButton } from '@/components/catalog/overflow-button';
import { SaveButton } from '@/components/catalog/save-button';
import { useSaveItem } from '@/hooks/use-catalog-mutations';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export function SearchResultRow({ result }: { result: SearchResultItem }) {
  const saveItem = useSaveItem();
  const isProfile = result.type === 'profile';

  function openResultMenu() {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => saveItem.mutate({ itemId: result.id, isSaved: !result.isSaved }),
      },
      {
        label: 'Go to Artist',
        onSelect: () =>
          router.push({ pathname: '/search/artist/[slug]', params: { slug: result.artistSlug } }),
      },
    ]);
  }

  return (
    <View testID={`result-${result.id}`} style={styles.row}>
      <Image
        source={IMAGE_ASSETS[result.imageKey]}
        style={[styles.artwork, isProfile && styles.profileArtwork]}
      />

      <View accessible style={styles.details}>
        <Text numberOfLines={1} style={styles.title}>
          {result.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {result.subtitle}
        </Text>
      </View>

      <View style={styles.actions}>
        {result.hasOverflowMenu ? (
          <OverflowButton
            testID={`result-overflow-${result.id}`}
            subject={result.title}
            onPress={openResultMenu}
          />
        ) : null}
        <SaveButton itemId={result.id} itemTitle={result.title} isSaved={result.isSaved} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  artwork: {
    width: 48,
    height: 48,
  },
  profileArtwork: {
    borderRadius: 24,
  },
  details: {
    flex: 1,
    gap: 1,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
  },
});
