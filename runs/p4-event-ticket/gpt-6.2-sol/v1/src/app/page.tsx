import type { Metadata } from 'next';
import { AboutEvent } from '@/features/event/about-event';
import { EventCommunity } from '@/features/event/event-community';
import { EventCover, EventOverview } from '@/features/event/event-overview';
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
      <SiteHeader viewer={viewer} eventTitle={event.title} />
      <main id="event" className="mx-auto w-full max-w-[1032px] px-5 pt-6 pb-16 md:px-8 md:pt-10">
        <div className="grid min-w-0 gap-y-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] md:grid-rows-[auto_1fr] md:gap-x-8 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)] lg:gap-x-16 xl:gap-x-[70px]">
          <EventCover title={event.title} imageUrl={event.coverImageUrl} themeColor={event.themeColor} />

          <div className="flex min-w-0 flex-col gap-7 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventOverview event={event} />
            <RegistrationCard registration={event.registration} ticket={ticket} slug={event.slug} startsInLabel={event.schedule.startsInLabel} />
            <AboutEvent about={event.about} />
          </div>

          <EventCommunity slug={event.slug} community={event.presentedBy} hosts={event.hostedBy} going={event.going} />
        </div>
      </main>
    </>
  );
}
