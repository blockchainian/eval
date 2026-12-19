import Image from 'next/image';
import { fetchViewer, fetchEventDetail, fetchEventTicket } from '@/lib/api/client';
import { Header } from '@/features/event/header';
import { Community } from '@/features/event/community';
import { EventDetails, About } from '@/features/event/details';
import { Registration } from '@/features/event/registration';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { title, schedule, venue } = await fetchEventDetail();

  return { title, description: [title, schedule.displayDate, venue.name, venue.city].join(' · ') };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <Header viewer={viewer} title={event.title} />
      <main className="event-layout">
        <div className="cover relative isolate">
          <div
            className="absolute -inset-[16%] -z-10 opacity-20 blur-2xl"
            style={{
              background: `radial-gradient(closest-side, ${event.themeColor} 50%, transparent)`,
            }}
          />
          <Image
            src={event.coverImageUrl}
            alt={event.title}
            width={658}
            height={658}
            preload
            unoptimized
            className="aspect-square w-full rounded-[20px]"
          />
        </div>
        <div className="details min-w-0">
          <EventDetails event={event} />
          <Registration event={event} ticket={ticket} />
          <About about={event.about} />
        </div>
        <Community event={event} />
      </main>
    </>
  );
}
