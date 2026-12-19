import { AboutEventSection } from '@/features/event-detail/about-event-section';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeaderDetails } from '@/features/event-detail/event-header-details';
import { EventUtilityLinks } from '@/features/event-detail/event-utility-links';
import { GoingSection } from '@/features/event-detail/going-section';
import { HostedBySection } from '@/features/event-detail/hosted-by-section';
import { PresentedByCard } from '@/features/event-detail/presented-by-card';
import { RegistrationCard } from '@/features/event-detail/registration-card';
import { TopNav } from '@/features/event-detail/top-nav';
import {
  fetchEventDetail,
  fetchEventTicket,
  fetchViewer,
} from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <div className="min-h-dvh overflow-x-clip bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <TopNav viewer={viewer} />

      <main className="mx-auto w-full max-w-[640px] px-4 pt-6 pb-16 sm:px-6 lg:max-w-[980px] lg:pt-8">
        <div className="grid grid-cols-1 gap-y-7 lg:grid-cols-[330px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-7">
          <div className="lg:col-start-1 lg:row-start-1">
            <EventCover
              coverImageUrl={event.coverImageUrl}
              title={event.title}
              themeColor={event.themeColor}
            />
          </div>

          <div className="space-y-6 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <EventHeaderDetails
              featuredIn={event.featuredIn}
              title={event.title}
              schedule={event.schedule}
              venue={event.venue}
            />

            <RegistrationCard event={event} ticket={ticket} />

            <AboutEventSection
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          <aside
            aria-label="Event community and attendees"
            className="space-y-6 lg:col-start-1 lg:row-start-2"
          >
            <PresentedByCard
              eventSlug={event.slug}
              community={event.presentedBy}
            />

            <HostedBySection hosts={event.hostedBy} />

            <GoingSection going={event.going} />

            <EventUtilityLinks
              eventSlug={event.slug}
              eventTitle={event.title}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
