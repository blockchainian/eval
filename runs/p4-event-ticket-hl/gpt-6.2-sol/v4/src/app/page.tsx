import Image from 'next/image';
import type { CSSProperties } from 'react';
import { EventAbout, EventHeading, EventSidebar } from '@/features/event/event-details';
import { RegistrationCard } from '@/features/event/registration-card';
import { SiteHeader } from '@/features/event/site-header';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([fetchViewer(), fetchEventDetail(), fetchEventTicket()]);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="event-layout" style={{ '--accent-event': event.themeColor } as CSSProperties}>
        <Image className="event-cover" src={event.coverImageUrl} width={660} height={660}
          sizes="(max-width: 767px) calc(100vw - 32px), 330px" alt={`${event.title} cover`} preload />
        <div className="event-main">
          <EventHeading title={event.title} featuredIn={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <RegistrationCard registration={event.registration} ticket={ticket} startsIn={event.schedule.startsInLabel} />
          <EventAbout about={event.about} />
        </div>
        <EventSidebar presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
