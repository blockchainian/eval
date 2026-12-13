import { PresentedBy } from '@/features/community/components/presented-by';
import { AboutEvent } from '@/features/event/components/about-event';
import { EventCover } from '@/features/event/components/event-cover';
import { EventHeading } from '@/features/event/components/event-heading';
import { EventUtilityLinks } from '@/features/event/components/event-utility-links';
import { GoingList } from '@/features/event/components/going-list';
import { HostedBy } from '@/features/event/components/hosted-by';
import { TopNav } from '@/features/navigation/components/top-nav';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <div className="min-h-dvh overflow-x-clip">
      <TopNav viewer={viewer} />

      <main className="mx-auto grid max-w-[980px] grid-cols-1 gap-y-6 px-4 pt-5 pb-16 md:grid-cols-[260px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:px-6 md:pt-8 lg:grid-cols-[330px_minmax(0,590px)] lg:justify-between lg:gap-x-10">
        <div className="md:col-start-1 md:row-start-1">
          <EventCover
            title={event.title}
            coverImageUrl={event.coverImageUrl}
            themeColor={event.themeColor}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeading
            title={event.title}
            featuredIn={event.featuredIn}
            schedule={event.schedule}
            venue={event.venue}
          />
          <RegistrationCard
            registration={event.registration}
            startsInLabel={event.schedule.startsInLabel}
            ticket={ticket}
          />
          <AboutEvent heading={event.about.heading} blocks={event.about.blocks} />
        </div>

        <div className="flex min-w-0 flex-col gap-5 md:col-start-1 md:row-start-2">
          <PresentedBy community={event.presentedBy} />
          <HostedBy hosts={event.hostedBy} />
          <GoingList going={event.going} />
          <EventUtilityLinks />
        </div>
      </main>
    </div>
  );
}
