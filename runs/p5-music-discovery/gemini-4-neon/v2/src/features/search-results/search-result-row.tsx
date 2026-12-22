import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { OverflowMenuButton } from '@/components/ui/overflow-menu-button';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  item: SearchResultItem;
  onPressItem: (item: SearchResultItem) => void;
  onToggleSave: (item: SearchResultItem) => void;
  onPressOverflow: (item: SearchResultItem) => void;
}

export function SearchResultRow({
  item,
  onPressItem,
  onToggleSave,
  onPressOverflow,
}: SearchResultRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        testID={`search-result-row-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${item.subtitle}`}
        onPress={() => onPressItem(item)}
        style={({ pressed }) => [styles.mainPressable, pressed && styles.pressed]}
      >
        <Image
          source={IMAGE_ASSETS[item.imageKey]}
          style={[
            styles.cover,
            item.type === 'profile' && styles.profileCover,
          ]}
          contentFit="cover"
        />

        <View style={styles.textBlock}>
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
          <OverflowMenuButton
            testID={`search-overflow-${item.id}`}
            accessibilityLabel={`More options for ${item.title}`}
            onPress={() => onPressOverflow(item)}
          />
        ) : null}

        <SaveCircleButton
          testID={`search-save-${item.id}`}
          isSaved={item.isSaved}
          itemTitle={item.title}
          onPress={() => onToggleSave(item)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    gap: spacing.xs,
  },
  mainPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.72,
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
  textBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.trackTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
