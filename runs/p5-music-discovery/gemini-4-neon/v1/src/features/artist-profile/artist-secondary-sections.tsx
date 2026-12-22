import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { CalendarDateTile } from '@/components/ui/calendar-date-tile';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
} from '@/types/music';

export function ArtistClipsSection({ clips }: { clips: ArtistClip[] }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        Clips
      </Text>
      {clips.map((clip) => (
        <Pressable
          key={clip.id}
          testID={`artist-clip-row-${clip.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
          onPress={() => {
            triggerSelectionHaptic();
            Alert.alert(clip.title, `Clip duration: ${clip.durationLabel}`);
          }}
          style={({ pressed }) => [styles.clipRow, pressed && styles.pressed]}
        >
          <View style={styles.clipThumbWrapper}>
            <Image
              source={IMAGE_ASSETS[clip.imageKey]}
              style={styles.clipThumb}
              contentFit="cover"
            />
            <View style={styles.clipPlayBadge}>
              <SymbolView name="play.fill" tintColor={colors.white} size={10} />
            </View>
          </View>
          <View style={styles.textColumn}>
            <Text style={styles.rowTitle} numberOfLines={2}>
              {clip.title}
            </Text>
            <Text style={styles.rowSubtitle}>{clip.durationLabel}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function ArtistEventsSection({
  events,
  onToggleSave,
  isSavePending = false,
}: {
  events: ArtistEventItem[];
  onToggleSave: (eventId: string) => void;
  isSavePending?: boolean;
}) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        Upcoming Events
      </Text>
      {events.map((event) => (
        <View
          key={event.id}
          testID={`artist-event-row-${event.id}`}
          style={styles.eventRow}
        >
          <CalendarDateTile
            monthShort={event.monthShort}
            dayOfMonth={event.dayOfMonth}
          />
          <View style={styles.textColumn}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {event.title}
            </Text>
            <Text style={styles.rowSubtitle} numberOfLines={2}>
              {event.subtitle}
            </Text>
          </View>
          <SaveCircleButton
            testID={`artist-event-save-${event.id}`}
            isSaved={event.isSaved}
            itemTitle={event.venue}
            disabled={isSavePending}
            onPress={() => onToggleSave(event.id)}
          />
        </View>
      ))}
    </View>
  );
}

export function ArtistMerchSection({ merch }: { merch: ArtistMerchItem[] }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        Merch
      </Text>
      {merch.map((item) => (
        <Pressable
          key={item.id}
          testID={`artist-merch-row-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${item.priceDisplay}`}
          onPress={() => {
            triggerSelectionHaptic();
            Alert.alert(item.title, `Official merch • ${item.priceDisplay}`);
          }}
          style={({ pressed }) => [styles.merchRow, pressed && styles.pressed]}
        >
          <Image
            source={IMAGE_ASSETS[item.imageKey]}
            style={styles.merchImage}
            contentFit="cover"
          />
          <View style={styles.textColumn}>
            <Text style={styles.rowTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.priceText}>{item.priceDisplay}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: 18,
    gap: 12,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginBottom: 2,
  },
  clipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    gap: 14,
  },
  clipThumbWrapper: {
    width: 56,
    height: 72,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  clipThumb: {
    width: '100%',
    height: '100%',
  },
  clipPlayBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    gap: 12,
  },
  merchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    gap: 14,
  },
  merchImage: {
    width: 64,
    height: 64,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  textColumn: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  rowSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  priceText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.72,
  },
});
