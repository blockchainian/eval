import { StyleSheet, Text, View } from 'react-native';
import { EventDateBadge } from '@/components/ui/event-date-badge';
import { SaveCircleButton } from '@/components/ui/save-circle-button';
import { colors } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface SearchUpcomingEventRowProps {
  upcomingEvent: ArtistEventItem;
  isSavePending: boolean;
  onToggleSave: (eventId: string) => void;
}

export function SearchUpcomingEventRow({
  upcomingEvent,
  isSavePending,
  onToggleSave,
}: SearchUpcomingEventRowProps) {
  return (
    <View style={styles.row} testID={`upcoming-event-row-${upcomingEvent.id}`}>
      <EventDateBadge
        monthShort={upcomingEvent.monthShort}
        dayOfMonth={upcomingEvent.dayOfMonth}
      />

      <View style={styles.textColumn}>
        <Text style={styles.title} numberOfLines={1}>
          {upcomingEvent.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {upcomingEvent.subtitle}
        </Text>
      </View>

      <SaveCircleButton
        testID={`save-button-${upcomingEvent.id}`}
        itemTitle={`${upcomingEvent.title} ${upcomingEvent.venue}`}
        isSaved={upcomingEvent.isSaved}
        disabled={isSavePending}
        onToggleSave={() => {
          onToggleSave(upcomingEvent.id);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 10,
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
  },
});
