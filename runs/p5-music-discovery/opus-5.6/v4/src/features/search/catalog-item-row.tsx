import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SaveButton } from '@/components/library/save-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { MoreIcon } from '@/components/ui/icons';
import { useSaveMutation } from '@/hooks/use-catalog-mutations';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchResultItem, SearchResultType } from '@/types/music';

const ARTWORK_RADIUS_BY_TYPE: Record<SearchResultType, number> = {
  song: 0,
  album: 0,
  playlist: radius.sm,
  profile: radius.pill,
};

export interface CatalogItemRowProps {
  catalogItem: SearchResultItem;
}

export function CatalogItemRow({ catalogItem }: CatalogItemRowProps) {
  return (
    <View style={styles.row}>
      <Image
        source={IMAGE_ASSETS[catalogItem.imageKey]}
        style={[styles.artwork, { borderRadius: ARTWORK_RADIUS_BY_TYPE[catalogItem.type] }]}
        contentFit="cover"
      />

      <View accessible style={styles.details}>
        <Text numberOfLines={1} style={styles.title}>
          {catalogItem.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {catalogItem.subtitle}
        </Text>
      </View>

      {catalogItem.hasOverflowMenu ? <CatalogItemMenuButton catalogItem={catalogItem} /> : null}

      <SaveButton item={catalogItem} />
    </View>
  );
}

function CatalogItemMenuButton({ catalogItem }: CatalogItemRowProps) {
  const { mutate: updateSaved } = useSaveMutation();
  const { id, title, isSaved, artistSlug } = catalogItem;

  const openItemMenu = () => {
    showActionMenu(title, [
      {
        label: isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => updateSaved({ itemId: id, isSaved: !isSaved }),
      },
      {
        label: 'Go to Artist',
        onSelect: () =>
          router.push({ pathname: '/search/artist/[slug]', params: { slug: artistSlug } }),
      },
    ]);
  };

  return (
    <HapticPressable
      accessibilityLabel={`More options for ${title}`}
      hitSlop={{ left: spacing.sm }}
      onPress={openItemMenu}
      style={styles.menuButton}
    >
      <MoreIcon size={21} />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  artwork: {
    width: 48,
    height: 48,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  // Ends where the save button's touch area starts, so the two never overlap.
  menuButton: {
    width: 36,
    minHeight: 44,
    marginRight: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
