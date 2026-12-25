import { FeaturedBadge } from '@/features/event/components/featured-badge';
import { ScheduleRow } from '@/features/event/components/schedule-row';
import { VenueRow } from '@/features/event/components/venue-row';
import type { EventDetail } from '@/types/event';

type EventSummaryProps = {
  event: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;
};

export function EventSummary({ event }: EventSummaryProps) {
  return (
    <div>
      <FeaturedBadge featuredIn={event.featuredIn} />

      <h1 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-balance text-ink lg:text-[2.75rem] lg:leading-[1.1]">
        {event.title}
      </h1>

      <div className="mt-5 space-y-4">
        <ScheduleRow schedule={event.schedule} />
        <VenueRow venue={event.venue} />
      </div>
    </div>
  );
}
