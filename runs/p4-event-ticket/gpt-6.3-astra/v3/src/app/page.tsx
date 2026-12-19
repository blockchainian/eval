import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { EventDetails, About } from '@/features/event/details';
import { Registration } from '@/features/event/registration';
import { Community } from '@/features/event/community';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);

  return (
    <>
      <Navigation viewer={viewer} eventTitle={event.title} />
      <main className="mx-auto grid max-w-[1016px] items-start gap-y-7 px-5 pt-5 pb-20 md:grid-cols-[minmax(240px,34%)_minmax(0,1fr)] md:grid-rows-[max-content_1fr] md:gap-x-9 md:pt-12 lg:grid-cols-[330px_1fr] lg:gap-x-16">
        <div className="relative isolate mx-auto w-full max-w-md">
          <div
            aria-hidden
            className="absolute -inset-[5%] -z-10 rounded-full opacity-30 blur-2xl"
            style={{ background: `radial-gradient(${event.themeColor} 32%, transparent 72%)` }}
          />
          <Image src={event.coverImageUrl} alt={event.title} width={660} height={660}
            preload sizes="(min-width: 1024px) 330px, (min-width: 768px) 34vw, 100vw"
            className="aspect-square w-full rounded-[22px] object-cover" />
        </div>
        <article className="min-w-0 space-y-8 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventDetails event={event} />
          <Registration registration={event.registration} ticket={ticket} startsInLabel={event.schedule.startsInLabel} />
          <About about={event.about} />
        </article>
        <Community event={event} />
      </main>
    </>
  );
}
