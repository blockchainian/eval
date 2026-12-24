import { StyleSheet, Text, View } from 'react-native';
import { EventCalendarBadge } from '@/components/ui/event-calendar-badge';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import { colors, spacing } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

interface UpcomingEventRowProps {
  event: ArtistEventItem;
  onToggleSave: (itemId: string) => void;
  isSavePending: boolean;
}

export function UpcomingEventRow({
  event,
  onToggleSave,
  isSavePending,
}: UpcomingEventRowProps) {
  return (
    <View style={styles.row}>
      <EventCalendarBadge
        monthShort={event.monthShort}
        dayOfMonth={event.dayOfMonth}
      />

      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {event.subtitle}
        </Text>
      </View>

      <SaveToggleButton
        testID="upcoming-event-save-button"
        isSaved={event.isSaved}
        itemTitle={event.title}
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
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: 10,
  },
  meta: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.xs,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
