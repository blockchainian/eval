import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Image from 'next/image';
import { EventAbout, EventHeader } from '@/features/event/event-details';
import { EventSidebar } from '@/features/event/event-sidebar';
import { RegistrationCard } from '@/features/event/registration-card';
import { SiteHeader } from '@/features/event/site-header';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();
  return { title: event.title };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="event-layout" style={{ '--accent-event': event.themeColor } as CSSProperties}>
        <Image
          className="event-cover"
          src={event.coverImageUrl}
          alt={event.title}
          width={660}
          height={660}
          sizes="(max-width: 767px) calc(100vw - 40px), 330px"
          preload
        />
        <div className="event-main">
          <EventHeader event={event} />
          <RegistrationCard event={event} ticket={ticket} />
          <EventAbout about={event.about} />
        </div>
        <EventSidebar event={event} />
      </main>
    </>
  );
}
