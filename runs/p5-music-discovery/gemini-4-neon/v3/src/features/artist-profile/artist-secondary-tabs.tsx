import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { CalendarDateTile } from '@/components/ui/calendar-date-tile';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
} from '@/types/music';

export interface ArtistClipsSectionProps {
  clips: ArtistClip[];
}

export function ArtistClipsSection({ clips }: ArtistClipsSectionProps) {
  const handlePressClip = (clip: ArtistClip) => {
    triggerSelectionHaptic();
    Alert.alert(clip.title, `Clip preview (${clip.durationLabel}).`);
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeading} accessibilityRole="header">
        Clips
      </Text>

      <View style={styles.cardList}>
        {clips.map((clip) => (
          <Pressable
            key={clip.id}
            testID={`artist-clip-${clip.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
            onPress={() => handlePressClip(clip)}
            style={({ pressed }) => [
              styles.clipCard,
              pressed && styles.pressed,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[clip.imageKey]}
              style={styles.clipImage}
              contentFit="cover"
              accessible={false}
            />

            <View style={styles.cardBody}>
              <Text style={styles.rowTitle} numberOfLines={2}>
                {clip.title}
              </Text>
              <Text style={styles.rowSubtitle} numberOfLines={1}>
                {clip.durationLabel}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export interface ArtistEventsSectionProps {
  events: ArtistEventItem[];
  isSavePending: boolean;
  onToggleSaveEvent: (eventItem: ArtistEventItem) => void;
}

export function ArtistEventsSection({
  events,
  isSavePending,
  onToggleSaveEvent,
}: ArtistEventsSectionProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeading} accessibilityRole="header">
        Events
      </Text>

      <View style={styles.eventList}>
        {events.map((eventItem) => (
          <View key={eventItem.id} style={styles.eventRow}>
            <CalendarDateTile
              monthShort={eventItem.monthShort}
              dayOfMonth={eventItem.dayOfMonth}
            />

            <View style={styles.cardBody}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {eventItem.title}
              </Text>
              <Text style={styles.rowSubtitle} numberOfLines={2}>
                {eventItem.subtitle}
              </Text>
            </View>

            <SaveToggleButton
              testID={`artist-event-save-${eventItem.id}`}
              isSaved={eventItem.isSaved}
              itemTitle={eventItem.venue}
              disabled={isSavePending}
              onPress={() => onToggleSaveEvent(eventItem)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

export interface ArtistMerchSectionProps {
  merch: ArtistMerchItem[];
}

export function ArtistMerchSection({ merch }: ArtistMerchSectionProps) {
  const handlePressMerch = (merchItem: ArtistMerchItem) => {
    triggerSelectionHaptic();
    Alert.alert(merchItem.title, `Official artist merch • ${merchItem.priceDisplay}`);
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeading} accessibilityRole="header">
        Merch
      </Text>

      <View style={styles.cardList}>
        {merch.map((merchItem) => (
          <Pressable
            key={merchItem.id}
            testID={`artist-merch-${merchItem.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${merchItem.title}, ${merchItem.priceDisplay}`}
            onPress={() => handlePressMerch(merchItem)}
            style={({ pressed }) => [
              styles.merchCard,
              pressed && styles.pressed,
            ]}
          >
            <Image
              source={IMAGE_ASSETS[merchItem.imageKey]}
              style={styles.merchImage}
              contentFit="cover"
              accessible={false}
            />

            <View style={styles.cardBody}>
              <Text style={styles.rowTitle} numberOfLines={2}>
                {merchItem.title}
              </Text>
              <Text style={styles.priceText} numberOfLines={1}>
                {merchItem.priceDisplay}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  cardList: {
    gap: spacing.md,
  },
  clipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  clipImage: {
    width: 64,
    height: 84,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceElevated,
  },
  eventList: {
    gap: spacing.md,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
  },
  merchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  merchImage: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceElevated,
  },
  cardBody: {
    flex: 1,
    gap: spacing.xs,
  },
  rowTitle: {
    ...typography.rowTitle,
    fontSize: 15,
    color: colors.textPrimary,
  },
  rowSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  priceText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.75,
  },
});
