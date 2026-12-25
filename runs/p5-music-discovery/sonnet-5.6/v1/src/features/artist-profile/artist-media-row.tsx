import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { AssetKey } from '@/types/music';

interface ArtistMediaRowProps {
  title: string;
  detail: string;
  imageKey: AssetKey;
}

/** A read-only artwork row, used for clips and merch. */
export function ArtistMediaRow({ title, detail, imageKey }: ArtistMediaRowProps) {
  return (
    <View accessible style={styles.row}>
      <Image source={IMAGE_ASSETS[imageKey]} contentFit="cover" style={styles.cover} />

      <View style={styles.details}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
  },
  details: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  detail: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
