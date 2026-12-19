import Image from 'next/image';
import type { CSSProperties } from 'react';
import { EventAbout, EventDetails } from '@/features/event/event-details';
import { EventCommunity } from '@/features/event/event-community';
import { EventHeader } from '@/features/event/event-header';
import { RegistrationCard } from '@/features/event/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([fetchViewer(), fetchEventDetail(), fetchEventTicket()]);

  return (
    <>
      <EventHeader viewer={viewer} eventTitle={event.title} />
      <main className="event-layout" id="event">
        <div className="event-cover" style={{ '--cover-color': event.themeColor } as CSSProperties}>
          <Image src={event.coverImageUrl} alt={`${event.title} cover`} width={658} height={658} preload
            sizes="(min-width: 1024px) 330px, (min-width: 768px) 290px, (min-width: 460px) 420px, calc(100vw - 40px)" />
        </div>
        <div className="event-main">
          <EventDetails title={event.title} featuredIn={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <RegistrationCard slug={event.slug} registration={event.registration} ticket={ticket} startsIn={event.schedule.startsInLabel} />
          <EventAbout about={event.about} />
        </div>
        <EventCommunity slug={event.slug} presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
