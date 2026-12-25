import { StyleSheet, Text, View, type StyleProp } from 'react-native';
import { Image, type ImageStyle } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { AssetKey } from '@/types/music';

export interface ArtworkRowProps {
  title: string;
  detail: string;
  imageKey: AssetKey;
  /** Sets the artwork's width and height. */
  artworkStyle: StyleProp<ImageStyle>;
}

export function ArtworkRow({
  title,
  detail,
  imageKey,
  artworkStyle,
}: ArtworkRowProps) {
  return (
    <View accessible style={styles.row}>
      <Image
        source={IMAGE_ASSETS[imageKey]}
        contentFit="cover"
        accessible={false}
        style={[styles.artwork, artworkStyle]}
      />

      <View style={styles.details}>
        <Text numberOfLines={2} style={styles.title}>
          {title}
        </Text>
        <Text style={styles.detail}>{detail}</Text>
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
  },
  artwork: {
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  details: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  detail: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
