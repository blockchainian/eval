import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { Community } from '@/features/event/community';
import { EventHeader, About } from '@/features/event/details';
import { Registration } from '@/features/event/registration';
import '@/features/event/event.css';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);

  return (
    <>
      <title>{event.title}</title>
      <Navigation viewer={viewer} />
      <main className="event-layout">
        <div className="sidebar">
          <Image className="cover" src={event.coverImageUrl} alt={event.title}
            style={{ boxShadow: `0 14px 52px -8px ${event.themeColor}55` }}
            width={330} height={330} unoptimized preload />
          <Community event={event} />
        </div>
        <article>
          <EventHeader event={event} />
          <Registration registration={event.registration} ticket={ticket}
            startsIn={event.schedule.startsInLabel} />
          <About about={event.about} />
        </article>
      </main>
    </>
  );
}
