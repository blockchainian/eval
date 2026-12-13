import type { Metadata } from 'next';
import { EventAbout } from '@/features/event/event-about';
import { EventCover } from '@/features/event/event-cover';
import { EventDetails } from '@/features/event/event-details';
import { EventHeader } from '@/features/event/event-header';
import { EventSidebar } from '@/features/event/event-sidebar';
import { RegistrationCard } from '@/features/event/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { title, presentedBy } = await fetchEventDetail();
  return { title, description: presentedBy.description };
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
      <main id="event" className="event-layout">
        <EventCover title={event.title} coverImageUrl={event.coverImageUrl} themeColor={event.themeColor} />
        <div className="event-main">
          <EventDetails title={event.title} featuredIn={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <RegistrationCard registration={event.registration} startsIn={event.schedule.startsInLabel} ticket={ticket} />
          <EventAbout {...event.about} />
        </div>
        <EventSidebar presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
