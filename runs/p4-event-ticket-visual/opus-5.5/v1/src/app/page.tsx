import { CommunityCard } from '@/features/event/components/community-card';
import { EventAbout } from '@/features/event/components/event-about';
import { EventCover } from '@/features/event/components/event-cover';
import { EventGoing } from '@/features/event/components/event-going';
import { EventHeading } from '@/features/event/components/event-heading';
import { EventHosts } from '@/features/event/components/event-hosts';
import { EventSupportLinks } from '@/features/event/components/event-support-links';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { SiteHeader } from '@/features/site-header/components/site-header';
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
      <main className="mx-auto w-full max-w-[calc(928px+2rem)] px-4 pt-2 pb-20 md:pt-4">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6">
          <EventCover
            title={event.title}
            coverImageUrl={event.coverImageUrl}
            themeColor={event.themeColor}
            className="md:col-start-1 md:row-start-1"
          />

          <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventHeading
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />
            <RegistrationCard
              eventSlug={event.slug}
              eventTitle={event.title}
              startsInLabel={event.schedule.startsInLabel}
              registration={event.registration}
              ticket={ticket}
            />
            <EventAbout heading={event.about.heading} blocks={event.about.blocks} />
          </div>

          <aside
            aria-label="Community and guests"
            className="flex min-w-0 flex-col gap-6 md:col-start-1 md:row-start-2 md:self-start"
          >
            <CommunityCard eventSlug={event.slug} community={event.presentedBy} />
            <EventHosts hosts={event.hostedBy} />
            <EventGoing going={event.going} />
            <EventSupportLinks eventSlug={event.slug} />
          </aside>
        </div>
      </main>
    </>
  );
}
