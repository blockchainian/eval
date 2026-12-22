import Image from 'next/image';
import { AttendeeCommunity } from '@/features/event/attendee-community';
import { EventAbout } from '@/features/event/event-about';
import { EventHeading } from '@/features/event/event-heading';
import { RegistrationCard } from '@/features/event/registration-card';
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
      <main className="mx-auto grid max-w-[960px] items-start gap-x-8 gap-y-6 px-4 pt-4 pb-12 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr]">
        <Image
          src={event.coverImageUrl}
          alt={`${event.title} cover`}
          width={658}
          height={658}
          sizes="(max-width: 767px) calc(100vw - 32px), 330px"
          preload
          className="h-auto w-full rounded-xl shadow-[0_14px_38px_#db162d46] md:col-start-1 md:row-start-1"
        />

        <div className="grid min-w-0 gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeading title={event.title} featuredIn={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <RegistrationCard slug={event.slug} registration={event.registration} startsIn={event.schedule.startsInLabel} ticket={ticket} />
          <EventAbout about={event.about} />
        </div>

        <div className="min-w-0 md:col-start-1 md:row-start-2">
          <AttendeeCommunity slug={event.slug} presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
        </div>
      </main>
    </>
  );
}
