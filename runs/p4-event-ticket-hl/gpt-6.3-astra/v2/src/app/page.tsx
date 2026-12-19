import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { About, EventHeader } from '@/features/event/details';
import { Community } from '@/features/registration/community';
import { Registration } from '@/features/registration/registration';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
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
      <Navigation viewer={viewer} />
      <main className="event-layout">
        <Image
          className="cover"
          style={{ boxShadow: `0 16px 55px -10px ${event.themeColor}55` }}
          src={event.coverImageUrl}
          alt={event.title}
          width={330}
          height={330}
          preload
          unoptimized
        />
        <article>
          <EventHeader event={event} />
          <Registration registration={event.registration} ticket={ticket} startsIn={event.schedule.startsInLabel} />
          <About about={event.about} />
        </article>
        <Community event={event} />
      </main>
    </>
  );
}
