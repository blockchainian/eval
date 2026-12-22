import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MediaRow } from '@/components/music/media-row';
import { IconButton } from '@/components/ui/icon-button';
import { SaveButton } from '@/components/ui/save-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  item: SearchResultItem;
  onToggleSave: (item: SearchResultItem) => void;
  onOpenMenu: (item: SearchResultItem) => void;
}

export function SearchResultRow({ item, onToggleSave, onOpenMenu }: SearchResultRowProps) {
  return (
    <MediaRow
      testID={`result-row-${item.id}`}
      leading={
        <Image
          source={IMAGE_ASSETS[item.imageKey]}
          contentFit="cover"
          accessible={false}
          style={[styles.cover, item.type === 'profile' && styles.round]}
        />
      }
      title={item.title}
      subtitle={item.subtitle}
      accessibilityLabel={`${item.title}, ${item.subtitle}`}
      trailing={
        <>
          {item.hasOverflowMenu ? (
            <IconButton
              symbol="ellipsis"
              size={20}
              color={colors.textSecondary}
              accessibilityLabel={`More options for ${item.title}`}
              onPress={() => onOpenMenu(item)}
            />
          ) : null}
          <SaveButton
            isSaved={item.isSaved}
            itemTitle={item.title}
            onPress={() => onToggleSave(item)}
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
  },
  round: {
    borderRadius: 24,
  },
});
