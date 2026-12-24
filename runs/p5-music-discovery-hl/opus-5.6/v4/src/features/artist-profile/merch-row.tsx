import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistMerchItem } from '@/types/music';

export function MerchRow({ merch }: { merch: ArtistMerchItem }) {
  return (
    <View testID={`merch-${merch.id}`} accessible style={styles.row}>
      <Image source={IMAGE_ASSETS[merch.imageKey]} style={styles.image} contentFit="cover" />

      <View style={styles.details}>
        <Text numberOfLines={2} style={styles.title}>
          {merch.title}
        </Text>
        <Text style={styles.price}>{merch.priceDisplay}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  image: {
    width: 64,
    height: 64,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  price: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
