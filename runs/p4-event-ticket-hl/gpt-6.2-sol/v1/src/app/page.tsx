import Image from 'next/image';
import { EventAbout, EventHeading } from '@/features/event/event-detail';
import { EventSidebar } from '@/features/event/event-sidebar';
import { RegistrationCard } from '@/features/event/registration-card';
import { SiteHeader } from '@/features/event/site-header';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import '@/features/event/event.css';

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
      <main className="event-layout" id="event">
        <div className="event-cover" style={{ color: event.themeColor }}>
          <Image
            src={event.coverImageUrl}
            alt={event.title}
            fill
            preload
            sizes="(max-width: 420px) calc(100vw - 32px), (max-width: 767px) 420px, (max-width: 980px) 35vw, 330px"
          />
        </div>
        <div className="event-main">
          <EventHeading event={event} />
          <RegistrationCard registration={event.registration} ticket={ticket} startsIn={event.schedule.startsInLabel} />
          <EventAbout about={event.about} />
        </div>
        <EventSidebar community={event.presentedBy} hosts={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
