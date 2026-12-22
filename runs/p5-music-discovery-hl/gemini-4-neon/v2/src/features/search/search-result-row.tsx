import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { presentNativeActionMenu } from '@/lib/feedback/native-menu';
import { colors, layout, radius, spacing } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  result: SearchResultItem;
  isSavePending: boolean;
  onToggleSave: (itemId: string) => void;
  onOpenArtist: (slug: string) => void;
}

export function SearchResultRow({
  result,
  isSavePending,
  onToggleSave,
  onOpenArtist,
}: SearchResultRowProps) {
  function openOverflowMenu() {
    triggerSelectionHaptic();
    presentNativeActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => {
          onToggleSave(result.id);
        },
      },
      {
        label: 'Go to Artist',
        onSelect: () => {
          onOpenArtist(result.artistSlug);
        },
      },
    ]);
  }

  function handleRowPress() {
    triggerSelectionHaptic();
    onOpenArtist(result.artistSlug);
  }

  return (
    <View style={styles.row} testID={`search-result-row-${result.id}`}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${result.title}, ${result.subtitle}`}
        onPress={handleRowPress}
        style={styles.mainContent}
        activeScale={0.98}
      >
        <Image
          source={IMAGE_ASSETS[result.imageKey]}
          style={[
            styles.artwork,
            result.type === 'profile' && styles.profileArtwork,
          ]}
          contentFit="cover"
          accessible={false}
        />

        <View style={styles.textColumn}>
          <Text style={styles.title} numberOfLines={1}>
            {result.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {result.subtitle}
          </Text>
        </View>
      </PressableScale>

      <View style={styles.actions}>
        {result.hasOverflowMenu ? (
          <PressableScale
            testID={`overflow-button-${result.id}`}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${result.title}`}
            onPress={openOverflowMenu}
            style={styles.overflowButton}
            activeScale={0.9}
          >
            <SymbolView
              name="ellipsis"
              tintColor={colors.textSecondary}
              size={18}
            />
          </PressableScale>
        ) : null}

        <SaveCircleButton
          testID={`save-button-${result.id}`}
          itemTitle={result.title}
          isSaved={result.isSaved}
          disabled={isSavePending}
          onToggleSave={() => {
            onToggleSave(result.id);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenHorizontalPadding,
    paddingRight: spacing.xs,
    paddingVertical: 7,
  },
  mainContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
  },
  profileArtwork: {
    borderRadius: radius.pill,
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overflowButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
