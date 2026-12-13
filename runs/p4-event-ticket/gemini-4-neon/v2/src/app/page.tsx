import { AboutEventSection } from '@/features/event-detail/about-event-section';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeader } from '@/features/event-detail/event-header';
import { EventUtilityLinks } from '@/features/event-detail/event-utility-links';
import { GoingSection } from '@/features/event-detail/going-section';
import { HostedBySection } from '@/features/event-detail/hosted-by-section';
import { PresentedByCard } from '@/features/event-detail/presented-by-card';
import { TopNavBar } from '@/features/navigation/top-nav-bar';
import { RegistrationCard } from '@/features/registration/registration-card';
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
      <TopNavBar viewer={viewer} />

      <main className="mx-auto max-w-[600px] px-4 pt-6 pb-16 sm:px-6 lg:max-w-[992px] lg:pt-8 lg:pb-20">
        <div className="grid grid-cols-1 gap-y-6 lg:grid-cols-[330px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-11 lg:gap-y-6">
          <div className="lg:col-start-1 lg:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <EventHeader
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

            <AboutEventSection
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          <aside
            aria-label="Event organizers and attendees"
            className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-2"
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
