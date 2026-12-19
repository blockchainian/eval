import { AboutEventSection } from '@/features/event-detail/components/about-event-section';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventHeader } from '@/features/event-detail/components/event-header';
import { GoingSection } from '@/features/event-detail/components/going-section';
import { HostedBySection } from '@/features/event-detail/components/hosted-by-section';
import { PresentedByCard } from '@/features/event-detail/components/presented-by-card';
import { RegistrationCard } from '@/features/event-detail/components/registration-card';
import { TopNavBar } from '@/features/event-detail/components/top-nav-bar';
import { UtilityLinks } from '@/features/event-detail/components/utility-links';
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
    <div className="min-h-dvh bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <TopNavBar viewer={viewer} eventTitle={event.title} />

      <main className="mx-auto w-full max-w-[1000px] px-4 pt-5 pb-16 sm:px-6 lg:px-5 lg:pt-8">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[272px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-8 md:gap-y-6 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-10 lg:gap-y-7">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="min-w-0 space-y-6 md:col-start-2 md:row-start-1 md:row-span-2">
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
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
            aria-label="Event organizers and attendees"
            className="min-w-0 space-y-5 md:col-start-1 md:row-start-2"
          >
            <PresentedByCard
              eventSlug={event.slug}
              community={event.presentedBy}
            />

            <HostedBySection hosts={event.hostedBy} />

            <GoingSection going={event.going} />

            <UtilityLinks eventSlug={event.slug} eventTitle={event.title} />
          </aside>
        </div>
      </main>
    </div>
  );
}
