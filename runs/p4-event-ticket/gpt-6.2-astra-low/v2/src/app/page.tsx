import Image from 'next/image';
import type { CSSProperties } from 'react';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/navigation/navigation';
import { Registration } from '@/features/registration/registration';
import { Community } from '@/features/community/community';
import { EventDetails } from '@/features/event/event-details';
import { AboutEvent } from '@/features/event/about-event';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);

  return (
    <>
      <Navigation viewer={viewer} />
      <main className="event-layout">
        <div className="event-rail">
          <div className="event-cover" style={{ '--cover-color': event.themeColor } as CSSProperties}>
            <Image src={event.coverImageUrl} alt={event.title} width={658} height={658}
              sizes="(max-width: 767px) 90vw, 330px" priority />
          </div>
          <div className="community-section"><Community event={event} /></div>
        </div>
        <div className="event-main">
          <EventDetails event={event} />
          <Registration registration={event.registration} readiness={event.registration.readiness} schedule={event.schedule} ticket={ticket} />
          <AboutEvent about={event.about} />
        </div>
      </main>
    </>
  );
}
