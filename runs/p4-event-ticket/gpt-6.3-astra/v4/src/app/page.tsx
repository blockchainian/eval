import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { EventNavigation } from '@/features/event/event-navigation';
import { EventDetails } from '@/features/event/event-details';
import { EventCommunity } from '@/features/event/event-community';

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
      <EventNavigation viewer={viewer} />
      <main className="mx-auto grid max-w-[976px] items-start gap-6 px-6 pt-4 pb-16 md:grid-cols-[330fr_566fr] md:grid-rows-[auto_1fr] md:gap-x-8">
        <Image
          src={event.coverImageUrl}
          alt={event.title}
          width={330}
          height={330}
          unoptimized
          preload
          className="aspect-square w-full rounded-xl"
          style={{ boxShadow: `0 16px 48px ${event.themeColor}47` }}
        />
        <EventDetails event={event} ticket={ticket} />
        <EventCommunity event={event} />
      </main>
    </>
  );
}
