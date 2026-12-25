import { StyleSheet, View } from 'react-native';
import { EventRow } from '@/components/music/event-row';
import { StatusMessage } from '@/components/ui/status-message';
import { useSaveItem } from '@/hooks/use-save-item';
import { spacing } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface ArtistEventsSectionProps {
  events: ArtistEventItem[];
}

export function ArtistEventsSection({ events }: ArtistEventsSectionProps) {
  const changeSave = useSaveItem();

  if (events.length === 0) {
    return <StatusMessage title="No upcoming events" />;
  }

  return (
    <View style={styles.list}>
      {events.map((event) => (
        <EventRow
          key={event.id}
          event={event}
          onToggleSave={() =>
            changeSave({ itemId: event.id, isSaved: !event.isSaved })
          }
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingTop: spacing.sm,
  },
});
