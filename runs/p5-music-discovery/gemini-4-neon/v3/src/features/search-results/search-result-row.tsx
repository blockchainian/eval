import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  result: SearchResultItem;
  onPressRow: (artistSlug: string) => void;
  onToggleSave: (itemId: string) => void;
  onOpenOverflowMenu: (result: SearchResultItem) => void;
  isSavePending?: boolean;
}

export function SearchResultRow({
  result,
  onPressRow,
  onToggleSave,
  onOpenOverflowMenu,
  isSavePending = false,
}: SearchResultRowProps) {
  const handleOverflowPress = () => {
    triggerSelectionHaptic();
    onOpenOverflowMenu(result);
  };

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${result.title}, ${result.subtitle}`}
        onPress={() => onPressRow(result.artistSlug)}
        style={({ pressed }) => [styles.rowButton, pressed && styles.pressed]}
      >
        <View style={styles.coverFrame}>
          <Image
            source={IMAGE_ASSETS[result.imageKey]}
            style={styles.coverImage}
            contentFit="cover"
            accessible={false}
          />
        </View>

        <View style={styles.metaColumn}>
          <Text style={styles.title} numberOfLines={1}>
            {result.title}
          </Text>

          <Text style={styles.subtitle} numberOfLines={1}>
            {result.subtitle}
          </Text>
        </View>
      </Pressable>

      <View style={styles.actionsRow}>
        {result.hasOverflowMenu ? (
          <Pressable
            testID={`overflow-button-${result.id}`}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${result.title}`}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={handleOverflowPress}
            style={({ pressed }) => [
              styles.overflowButton,
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name="ellipsis"
              size={18}
              tintColor={colors.textSecondary}
            />
          </Pressable>
        ) : null}

        <SaveToggleButton
          testID={`save-button-${result.id}`}
          isSaved={result.isSaved}
          itemTitle={result.title}
          disabled={isSavePending}
          onPress={() => onToggleSave(result.id)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  rowButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  coverFrame: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  metaColumn: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    fontSize: 15,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  overflowButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
