import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { ArtistMerchItem } from '@/types/music';

interface ArtistMerchSectionProps {
  merchItems: ArtistMerchItem[];
}

export function ArtistMerchSection({ merchItems }: ArtistMerchSectionProps) {
  return (
    <View style={styles.merchList}>
      {merchItems.map((merchItem) => (
        <View key={merchItem.id} accessible style={styles.merchRow}>
          <Image
            source={IMAGE_ASSETS[merchItem.imageKey]}
            contentFit="cover"
            style={styles.merchImage}
          />

          <View style={styles.merchText}>
            <Text numberOfLines={2} style={styles.title}>
              {merchItem.title}
            </Text>
            <Text style={styles.price}>{merchItem.priceDisplay}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  merchList: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  merchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  merchImage: {
    width: 80,
    height: 80,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  merchText: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  price: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
