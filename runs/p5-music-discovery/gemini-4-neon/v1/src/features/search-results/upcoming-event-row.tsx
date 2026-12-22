import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDateTile } from '@/components/ui/calendar-date-tile';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface UpcomingEventRowProps {
  event: ArtistEventItem;
  onPressEvent?: () => void;
  onToggleSave: (eventId: string) => void;
  isSavePending?: boolean;
}

export function UpcomingEventRow({
  event,
  onPressEvent,
  onToggleSave,
  isSavePending = false,
}: UpcomingEventRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        testID={`upcoming-event-row-${event.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${event.title}, ${event.monthShort} ${event.dayOfMonth}, ${event.subtitle}`}
        onPress={() => {
          triggerSelectionHaptic();
          onPressEvent?.();
        }}
        style={({ pressed }) => [styles.mainArea, pressed && styles.pressed]}
      >
        <CalendarDateTile
          monthShort={event.monthShort}
          dayOfMonth={event.dayOfMonth}
        />
        <View style={styles.textColumn}>
          <Text style={styles.title} numberOfLines={1}>
            {event.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {event.subtitle}
          </Text>
        </View>
      </Pressable>

      <SaveCircleButton
        testID={`save-button-${event.id}`}
        isSaved={event.isSaved}
        itemTitle={event.venue}
        disabled={isSavePending}
        onPress={() => onToggleSave(event.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    minHeight: 64,
    paddingVertical: 8,
    gap: spacing.md,
  },
  mainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  pressed: {
    opacity: 0.72,
  },
});
