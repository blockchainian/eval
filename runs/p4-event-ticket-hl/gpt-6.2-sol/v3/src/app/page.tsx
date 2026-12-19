import Image from 'next/image';
import { EventHeader, EventAbout } from '@/features/event/event-detail';
import { EventSidebar } from '@/features/event/event-sidebar';
import { RegistrationCard } from '@/features/event/registration-card';
import { SiteHeader } from '@/features/event/site-header';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="event-layout">
        <Image className="event-cover" src={event.coverImageUrl} alt={event.title} width={658}
          height={658} sizes="(max-width: 559px) calc(100vw - 32px), (max-width: 767px) 528px, 330px" preload />
        <div className="event-main" id="event">
          <EventHeader event={event} />
          <RegistrationCard registration={event.registration} ticket={ticket} startsIn={event.schedule.startsInLabel} />
          <EventAbout about={event.about} />
        </div>
        <EventSidebar event={event} />
      </main>
    </>
  );
}
