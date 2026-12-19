import Image from 'next/image';
import { Community } from '@/features/event/community';
import { EventAbout, EventHeading } from '@/features/event/event-details';
import { Registration } from '@/features/event/registration';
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
      <main className="event-layout page-width" id="event">
        <Image
          className="event-cover"
          src={event.coverImageUrl}
          alt={event.title}
          width={658}
          height={658}
          sizes="(max-width: 575px) calc(100vw - 40px), (max-width: 767px) 536px, 330px"
          preload
        />
        <div className="event-main">
          <EventHeading title={event.title} featured={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <Registration registration={event.registration} startsIn={event.schedule.startsInLabel} ticket={ticket} />
          <EventAbout about={event.about} />
        </div>
        <Community community={event.presentedBy} hosts={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
