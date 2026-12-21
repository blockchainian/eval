import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IconButton } from '@/components/ui/icon-button';
import { SaveButton } from '@/components/ui/save-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, sizes, spacing, typography } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface ResultRowProps {
  item: SearchResultItem;
  onToggleSave: () => void;
  onOpenMenu: () => void;
}

export function ResultRow({ item, onToggleSave, onOpenMenu }: ResultRowProps) {
  return (
    <View style={styles.row} testID={`result-${item.id}`}>
      <Image
        source={IMAGE_ASSETS[item.imageKey]}
        style={[styles.cover, item.type === 'profile' && styles.round]}
        contentFit="cover"
        accessible={false}
      />
      <View
        style={styles.text}
        accessible
        accessibilityLabel={`${item.title}, ${item.subtitle}`}
      >
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </View>
      <View style={styles.actions}>
        {item.hasOverflowMenu ? (
          <IconButton
            testID={`menu-${item.id}`}
            symbol="ellipsis"
            size={20}
            color={colors.textSecondary}
            accessibilityLabel={`More options for ${item.title}`}
            onPress={onOpenMenu}
          />
        ) : null}
        <SaveButton
          testID={`save-${item.id}`}
          title={item.title}
          isSaved={item.isSaved}
          onPress={onToggleSave}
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
  },
  cover: {
    width: sizes.artwork,
    height: sizes.artwork,
    borderRadius: 2,
  },
  round: {
    borderRadius: sizes.artwork / 2,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: -spacing.md,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
  },
});
