import { CalendarTile } from '@/components/music/calendar-tile';
import { MediaRow } from '@/components/music/media-row';
import { SaveButton } from '@/components/ui/save-button';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
  onToggleSave: (event: ArtistEventItem) => void;
}

/** Upcoming event row with a calendar tile and a save toggle. */
export function EventRow({ event, onToggleSave }: EventRowProps) {
  return (
    <MediaRow
      testID={`event-row-${event.id}`}
      leading={
        <CalendarTile monthShort={event.monthShort} dayOfMonth={event.dayOfMonth} />
      }
      title={event.title}
      subtitle={event.subtitle}
      accessibilityLabel={`${event.title}, ${event.monthShort} ${event.dayOfMonth}, ${event.subtitle}`}
      trailing={
        <SaveButton
          isSaved={event.isSaved}
          itemTitle={`${event.title} ${event.monthShort} ${event.dayOfMonth}`}
          onPress={() => onToggleSave(event)}
        />
      }
    />
  );
}
