import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { SaveButton } from '@/components/save-button';
import { useSavedItem } from '@/hooks/use-saved-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/show-action-menu';
import { colors, radius, spacing } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  result: SearchResultItem;
}

export function SearchResultRow({ result }: SearchResultRowProps) {
  const savedItem = useSavedItem();

  const openResultMenu = () => {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => {
          savedItem.mutate({ itemId: result.id, isSaved: !result.isSaved });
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
    ]);
  };

  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} />
      <View accessible style={styles.resultText}>
        <Text numberOfLines={1} style={styles.title}>
          {result.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {result.subtitle}
        </Text>
      </View>
      <View style={styles.actions}>
        {result.hasOverflowMenu ? (
          <PressableFeedback
            testID={`overflow-button-${result.id}`}
            accessibilityLabel={`More options for ${result.title}`}
            onPress={openResultMenu}
            style={styles.overflowButton}
          >
            <SymbolView
              name="ellipsis"
              size={17}
              tintColor={colors.textSecondary}
            />
          </PressableFeedback>
        ) : null}
        <SaveButton
          itemId={result.id}
          itemTitle={result.title}
          isSaved={result.isSaved}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: 3,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.sm / 2,
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
  },
  overflowButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
