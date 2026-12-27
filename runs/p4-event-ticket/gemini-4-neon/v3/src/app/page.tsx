import { EventAbout } from '@/features/event-detail/event-about';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeader } from '@/features/event-detail/event-header';
import { EventSidebarMeta } from '@/features/event-detail/event-sidebar-meta';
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

      <main className="mx-auto w-full max-w-[962px] px-4 pt-3 pb-16 md:pt-4">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[330px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
            />
          </div>

          <div className="min-w-0 space-y-6 md:col-start-2 md:row-start-1 md:row-span-2">
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />

            <RegistrationCard
              registration={event.registration}
              ticket={ticket}
              startsInLabel={event.schedule.startsInLabel}
            />

            <EventAbout about={event.about} />
          </div>

          <div className="md:col-start-1 md:row-start-2">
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
