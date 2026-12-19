import type { Metadata } from 'next';
import { EventDetails } from '@/features/event/event-details';
import { EventHeader } from '@/features/event/event-header';
import { EventCover, EventSidebar } from '@/features/event/event-sidebar';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();
  return { title: event.title, description: event.presentedBy.description };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <EventHeader viewer={viewer} eventTitle={event.title} />
      <main id="event-details" className="event-layout">
        <EventCover imageUrl={event.coverImageUrl} themeColor={event.themeColor} />
        <EventDetails event={event} ticket={ticket} />
        <EventSidebar community={event.presentedBy} hosts={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
