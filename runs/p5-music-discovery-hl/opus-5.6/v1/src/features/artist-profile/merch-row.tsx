import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistMerchItem } from '@/types/music';

export interface MerchRowProps {
  merchItem: ArtistMerchItem;
}

export function MerchRow({ merchItem }: MerchRowProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${merchItem.title}, ${merchItem.priceDisplay}`}
      style={styles.row}
    >
      <Image
        source={IMAGE_ASSETS[merchItem.imageKey]}
        contentFit="cover"
        style={styles.photo}
      />

      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.title}>
          {merchItem.title}
        </Text>
        <Text style={styles.price}>{merchItem.priceDisplay}</Text>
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
  photo: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  price: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
