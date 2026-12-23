import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { LibrarySaveButton } from '@/components/music/library-save-button';
import { OverflowMenuButton } from '@/components/music/overflow-menu-button';
import { useLibrarySave } from '@/hooks/use-library-save';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { SearchResultItem } from '@/types/music';

interface SearchResultRowProps {
  result: SearchResultItem;
}

export function SearchResultRow({ result }: SearchResultRowProps) {
  const { setLibrarySaved } = useLibrarySave();

  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${result.title}, ${result.subtitle}`}
        style={styles.resultSummary}
      >
        <Image
          source={IMAGE_ASSETS[result.imageKey]}
          style={styles.cover}
          contentFit="cover"
        />

        <View style={styles.resultText}>
          <Text numberOfLines={1} style={styles.title}>
            {result.title}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {result.subtitle}
          </Text>
        </View>
      </View>

      {result.hasOverflowMenu ? (
        <OverflowMenuButton
          subjectName={result.title}
          menuActions={[
            {
              label: result.isSaved ? 'Remove from Library' : 'Save to Library',
              destructive: result.isSaved,
              onSelect: () => {
                setLibrarySaved({ itemId: result.id, saved: !result.isSaved });
              },
            },
            {
              label: 'Go to Artist',
              onSelect: () => {
                router.push({
                  pathname: '/search/artist/[slug]',
                  params: { slug: result.artistSlug },
                });
              },
            },
          ]}
        />
      ) : null}

      <LibrarySaveButton
        itemId={result.id}
        itemName={result.title}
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
    paddingLeft: spacing.lg,
    paddingRight: 6,
  },
  resultSummary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 3,
    borderCurve: 'continuous',
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
