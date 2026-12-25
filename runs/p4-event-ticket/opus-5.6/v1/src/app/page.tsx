import type { Metadata } from 'next';
import { PresentedBy } from '@/features/community/components/presented-by';
import { AboutEvent } from '@/features/event/components/about-event';
import { EventCover } from '@/features/event/components/event-cover';
import { EventSummary } from '@/features/event/components/event-summary';
import { EventUtilityLinks } from '@/features/event/components/event-utility-links';
import { GoingSummary } from '@/features/event/components/going-summary';
import { HostedBy } from '@/features/event/components/hosted-by';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();

  return {
    title: event.title,
    description: `${event.schedule.displayDate} at ${event.venue.name}, ${event.venue.city}`,
  };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />

      {/* DOM order is the mobile task-first order; the grid moves the sidebar under the cover. */}
      <main className="mx-auto grid w-full max-w-[1000px] gap-x-8 gap-y-6 px-4 pt-4 pb-16 md:grid-cols-[260px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:px-8 md:pt-8 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-10">
        <EventCover
          title={event.title}
          coverImageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="min-w-0 space-y-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventSummary event={event} />
          <RegistrationCard
            registration={event.registration}
            ticket={ticket}
            startsInLabel={event.schedule.startsInLabel}
          />
          <AboutEvent about={event.about} />
        </div>

        <div className="min-w-0 space-y-6 max-md:border-t max-md:border-hairline max-md:pt-6">
          <PresentedBy community={event.presentedBy} />
          <HostedBy hosts={event.hostedBy} />
          <GoingSummary going={event.going} />
          <EventUtilityLinks />
        </div>
      </main>
    </>
  );
}
