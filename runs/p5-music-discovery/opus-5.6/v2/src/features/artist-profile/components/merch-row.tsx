import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistMerchItem } from '@/types/music';

export function MerchRow({ merch }: { merch: ArtistMerchItem }) {
  return (
    <View accessible style={styles.row}>
      <Image
        source={IMAGE_ASSETS[merch.imageKey]}
        contentFit="cover"
        style={styles.artwork}
      />
      <View style={styles.titles}>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  artwork: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  titles: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  price: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
