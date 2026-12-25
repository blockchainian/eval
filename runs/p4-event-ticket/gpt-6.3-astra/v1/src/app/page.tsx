import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { EventHeader, AboutEvent } from '@/features/event/event-details';
import { Community } from '@/features/event/community';
import { Registration } from '@/features/event/registration';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { title } = await fetchEventDetail();
  return { title };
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
      <main className="mx-auto grid max-w-[968px] grid-cols-1 gap-6 px-5 pt-4 pb-16 wrap-anywhere md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr] md:gap-x-8">
        <Image
          src={event.coverImageUrl}
          alt=""
          width={658}
          height={658}
          preload
          unoptimized
          className="aspect-square w-full rounded-xl"
          style={{ boxShadow: `0 16px 48px ${event.themeColor}47` }}
        />

        <div className="min-w-0 space-y-6 md:row-span-2">
          <EventHeader featuredIn={event.featuredIn} title={event.title} schedule={event.schedule} venue={event.venue} />
          <Registration registration={event.registration} startsIn={event.schedule.startsInLabel} ticket={ticket} />
          <AboutEvent about={event.about} />
        </div>

        <Community community={event.presentedBy} hosts={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
