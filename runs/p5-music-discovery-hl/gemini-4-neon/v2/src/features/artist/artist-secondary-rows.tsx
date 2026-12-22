import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { EventDateBadge } from '@/components/ui/event-date-badge';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, layout, radius, spacing } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
} from '@/types/music';

export interface ArtistClipRowProps {
  clip: ArtistClip;
  onSelectClip: (clip: ArtistClip) => void;
}

export function ArtistClipRow({ clip, onSelectClip }: ArtistClipRowProps) {
  return (
    <PressableScale
      testID={`artist-clip-row-${clip.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${clip.title}, duration ${clip.durationLabel}`}
      onPress={() => {
        triggerSelectionHaptic();
        onSelectClip(clip);
      }}
      style={styles.row}
      activeScale={0.98}
    >
      <Image
        source={IMAGE_ASSETS[clip.imageKey]}
        style={styles.clipThumbnail}
        contentFit="cover"
        accessible={false}
      />

      <View style={styles.textColumn}>
        <Text style={styles.title} numberOfLines={2}>
          {clip.title}
        </Text>
        <Text style={styles.subtitle}>{clip.durationLabel}</Text>
      </View>
    </PressableScale>
  );
}

export interface ArtistEventRowProps {
  artistEvent: ArtistEventItem;
  isSavePending: boolean;
  onToggleSave: (eventId: string) => void;
}

export function ArtistEventRow({
  artistEvent,
  isSavePending,
  onToggleSave,
}: ArtistEventRowProps) {
  return (
    <View style={styles.eventRow} testID={`artist-event-row-${artistEvent.id}`}>
      <EventDateBadge
        monthShort={artistEvent.monthShort}
        dayOfMonth={artistEvent.dayOfMonth}
      />

      <View style={styles.textColumn}>
        <Text style={styles.title} numberOfLines={1}>
          {artistEvent.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {artistEvent.subtitle}
        </Text>
      </View>

      <SaveCircleButton
        testID={`artist-event-save-${artistEvent.id}`}
        itemTitle={`${artistEvent.title} ${artistEvent.venue}`}
        isSaved={artistEvent.isSaved}
        disabled={isSavePending}
        onToggleSave={() => {
          onToggleSave(artistEvent.id);
        }}
      />
    </View>
  );
}

export interface ArtistMerchRowProps {
  merchItem: ArtistMerchItem;
  onSelectMerch: (merchItem: ArtistMerchItem) => void;
}

export function ArtistMerchRow({
  merchItem,
  onSelectMerch,
}: ArtistMerchRowProps) {
  return (
    <PressableScale
      testID={`artist-merch-row-${merchItem.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${merchItem.title}, ${merchItem.priceDisplay}`}
      onPress={() => {
        triggerSelectionHaptic();
        onSelectMerch(merchItem);
      }}
      style={styles.row}
      activeScale={0.98}
    >
      <Image
        source={IMAGE_ASSETS[merchItem.imageKey]}
        style={styles.merchArtwork}
        contentFit="cover"
        accessible={false}
      />

      <View style={styles.textColumn}>
        <Text style={styles.title} numberOfLines={2}>
          {merchItem.title}
        </Text>
        <Text style={styles.subtitle}>{merchItem.priceDisplay}</Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenHorizontalPadding,
    paddingVertical: 8,
    gap: spacing.md,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenHorizontalPadding,
    paddingRight: spacing.xs,
    paddingVertical: 8,
    gap: spacing.md,
  },
  clipThumbnail: {
    width: 48,
    height: 64,
    borderRadius: radius.sm,
  },
  merchArtwork: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
  },
  textColumn: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
