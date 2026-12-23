import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { EventHeader, AboutEvent } from '@/features/event/details';
import { Community } from '@/features/event/community';
import { Registration } from '@/features/event/registration';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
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
      <Navigation viewer={viewer} />

      <main className="mx-auto grid max-w-[968px] items-start gap-x-8 gap-y-6 px-5 pt-4 pb-16 md:grid-cols-[35.56%_1fr] md:grid-rows-[auto_1fr]">
        <Image
          src={event.coverImageUrl}
          alt={event.title}
          width={330}
          height={330}
          preload
          unoptimized
          className="aspect-square w-full rounded-xl"
          style={{ boxShadow: '0 14px 50px -10px ' + event.themeColor + '66' }}
        />

        <article className="min-w-0 space-y-6 md:col-start-2 md:row-start-1 md:row-end-3">
          <EventHeader event={event} />
          <Registration registration={event.registration} ticket={ticket} startsIn={event.schedule.startsInLabel} />
          <AboutEvent about={event.about} />
        </article>

        <Community event={event} />
      </main>
    </>
  );
}
