import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/ui/save-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistEventItem, ArtistMerchItem } from '@/types/music';

export function ClipRow({ clip }: { clip: ArtistClip }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.artwork} />
      <View style={styles.details}>
        <Text style={styles.title}>{clip.title}</Text>
        <Text style={styles.subtitle}>{clip.durationLabel}</Text>
      </View>
    </View>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.row}>
      <View style={styles.dateBlock}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton itemId={event.id} itemTitle={`${event.title} at ${event.venue}`} isSaved={event.isSaved} />
    </View>
  );
}

export function MerchRow({ merch }: { merch: ArtistMerchItem }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[merch.imageKey]} style={styles.artwork} />
      <View style={styles.details}>
        <Text style={styles.title}>{merch.title}</Text>
        <Text style={styles.subtitle}>{merch.priceDisplay}</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: 4,
  },
  dateBlock: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceElevated,
  },
  month: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  details: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
