import Image from 'next/image';
import { EventDetails } from '@/features/event/event-details';
import { EventSidebar } from '@/features/event/event-sidebar';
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
      <main className="mx-auto grid w-full max-w-[976px] gap-x-8 gap-y-6 px-6 pt-4 pb-12 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr]">
        <div className="min-w-0 md:col-start-1 md:row-start-1">
          <Image
            src={event.coverImageUrl}
            alt={event.title}
            width={658}
            height={658}
            sizes="(max-width: 767px) calc(100vw - 48px), (max-width: 976px) 34vw, 330px"
            preload
            unoptimized
            className="aspect-square w-full rounded-[13px] object-cover shadow-[0_15px_45px_#d9132d4a]"
          />
        </div>
        <EventDetails event={event} ticket={ticket} />
        <EventSidebar
          slug={event.slug}
          community={event.presentedBy}
          hosts={event.hostedBy}
          going={event.going}
        />
      </main>
    </>
  );
}
