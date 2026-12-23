import { View } from 'react-native';
import { EventRow } from '@/components/music/event-row';
import type { ArtistEventItem } from '@/types/music';

interface ArtistEventsSectionProps {
  events: ArtistEventItem[];
}

export function ArtistEventsSection({ events }: ArtistEventsSectionProps) {
  return (
    <View>
      {events.map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
    </View>
  );
}
