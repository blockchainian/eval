import { EventAbout } from '@/features/event-detail/components/event-about';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventHeader } from '@/features/event-detail/components/event-header';
import { EventSidebarMeta } from '@/features/event-detail/components/event-sidebar-meta';
import { RegistrationCard } from '@/features/event-detail/components/registration-card';
import { SiteHeader } from '@/features/event-detail/components/site-header';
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
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-neutral-900 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <SiteHeader viewer={viewer} />

      <main
        id="main-content"
        className="mx-auto max-w-[976px] px-4 pt-3 pb-16 sm:px-6 md:pt-4"
      >
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[290px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-0 lg:grid-cols-[330px_minmax(0,1fr)]">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="min-w-0 md:col-start-2 md:row-start-1 md:row-span-2">
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />

            <RegistrationCard
              eventTitle={event.title}
              startsInLabel={event.schedule.startsInLabel}
              registration={event.registration}
              ticket={ticket}
            />

            <EventAbout
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          <div className="min-w-0 md:col-start-1 md:row-start-2">
            <EventSidebarMeta
              eventTitle={event.title}
              presentedBy={event.presentedBy}
              hostedBy={event.hostedBy}
              going={event.going}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
