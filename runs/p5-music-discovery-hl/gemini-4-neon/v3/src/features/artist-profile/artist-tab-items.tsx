import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { EventCalendarBadge } from '@/components/ui/event-calendar-badge';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerLightHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
} from '@/types/music';

interface ArtistClipCardProps {
  clip: ArtistClip;
  onPressClip: (clip: ArtistClip) => void;
}

export function ArtistClipCard({ clip, onPressClip }: ArtistClipCardProps) {
  function handlePress() {
    triggerLightHaptic();
    onPressClip(clip);
  }

  return (
    <Pressable
      testID={`artist-clip-card-${clip.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      onPress={handlePress}
      style={({ pressed }) => [styles.cardRow, pressed && styles.pressed]}
    >
      <View style={styles.clipThumbContainer}>
        <Image
          source={IMAGE_ASSETS[clip.imageKey]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessible={false}
        />
        <View style={styles.clipPlayOverlay}>
          <SymbolView name="play.fill" tintColor={colors.white} size={14} />
        </View>
      </View>

      <View style={styles.metaColumn}>
        <Text style={styles.primaryText} numberOfLines={2}>
          {clip.title}
        </Text>
        <Text style={styles.secondaryText}>{clip.durationLabel}</Text>
      </View>
    </Pressable>
  );
}

interface ArtistEventRowProps {
  event: ArtistEventItem;
  isSavePending: boolean;
  onPressSave: (event: ArtistEventItem) => void;
}

export function ArtistEventRow({
  event,
  isSavePending,
  onPressSave,
}: ArtistEventRowProps) {
  return (
    <View style={styles.eventRow}>
      <EventCalendarBadge
        monthShort={event.monthShort}
        dayOfMonth={event.dayOfMonth}
      />

      <View style={styles.metaColumn}>
        <Text style={styles.primaryText} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={styles.secondaryText} numberOfLines={1}>
          {event.subtitle}
        </Text>
      </View>

      <SaveToggleButton
        testID={`artist-event-save-${event.id}`}
        isSaved={event.isSaved}
        itemTitle={event.title}
        disabled={isSavePending}
        onPress={() => onPressSave(event)}
      />
    </View>
  );
}

interface ArtistMerchCardProps {
  merchItem: ArtistMerchItem;
  onPressMerch: (merchItem: ArtistMerchItem) => void;
}

export function ArtistMerchCard({
  merchItem,
  onPressMerch,
}: ArtistMerchCardProps) {
  function handlePress() {
    triggerLightHaptic();
    onPressMerch(merchItem);
  }

  return (
    <Pressable
      testID={`artist-merch-card-${merchItem.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${merchItem.title}, ${merchItem.priceDisplay}`}
      onPress={handlePress}
      style={({ pressed }) => [styles.cardRow, pressed && styles.pressed]}
    >
      <Image
        source={IMAGE_ASSETS[merchItem.imageKey]}
        style={styles.merchImage}
        contentFit="cover"
        accessible={false}
      />

      <View style={styles.metaColumn}>
        <Text style={styles.primaryText} numberOfLines={2}>
          {merchItem.title}
        </Text>
        <Text style={styles.priceText}>{merchItem.priceDisplay}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  clipThumbContainer: {
    width: 64,
    height: 82,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clipPlayOverlay: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(17, 17, 17, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  merchImage: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  metaColumn: {
    flex: 1,
    gap: 4,
  },
  primaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
