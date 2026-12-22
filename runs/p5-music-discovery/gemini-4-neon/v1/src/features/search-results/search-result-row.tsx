import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  item: SearchResultItem;
  onPressItem: (item: SearchResultItem) => void;
  onToggleSave: (itemId: string) => void;
  onPressOverflow: (item: SearchResultItem) => void;
  isSavePending?: boolean;
}

export function SearchResultRow({
  item,
  onPressItem,
  onToggleSave,
  onPressOverflow,
  isSavePending = false,
}: SearchResultRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        testID={`search-result-row-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${item.subtitle}`}
        onPress={() => {
          triggerSelectionHaptic();
          onPressItem(item);
        }}
        style={({ pressed }) => [styles.mainArea, pressed && styles.pressed]}
      >
        <Image
          source={IMAGE_ASSETS[item.imageKey]}
          style={[
            styles.cover,
            item.type === 'profile' && styles.profileCover,
          ]}
          contentFit="cover"
          transition={120}
        />
        <View style={styles.textColumn}>
          <Text style={styles.title} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {item.subtitle}
          </Text>
        </View>
      </Pressable>

      <View style={styles.actions}>
        {item.hasOverflowMenu ? (
          <Pressable
            testID={`overflow-button-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${item.title}`}
            hitSlop={10}
            onPress={() => {
              triggerSelectionHaptic();
              onPressOverflow(item);
            }}
            style={({ pressed }) => [
              styles.overflowButton,
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name="ellipsis"
              tintColor={colors.textSecondary}
              size={18}
            />
          </Pressable>
        ) : null}

        <SaveCircleButton
          testID={`save-button-${item.id}`}
          isSaved={item.isSaved}
          itemTitle={item.title}
          disabled={isSavePending}
          onPress={() => onToggleSave(item.id)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    height: 64,
    gap: spacing.sm,
  },
  mainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  profileCover: {
    borderRadius: 24,
  },
  textColumn: {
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
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  overflowButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.68,
  },
});
