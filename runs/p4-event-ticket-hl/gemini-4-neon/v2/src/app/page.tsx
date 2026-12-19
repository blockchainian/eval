import { EventAbout } from '@/features/event-detail/components/event-about';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventHeader } from '@/features/event-detail/components/event-header';
import { EventSidebarMeta } from '@/features/event-detail/components/event-sidebar-meta';
import { RegistrationCard } from '@/features/event-detail/components/registration-card';
import { TopNav } from '@/features/event-detail/components/top-nav';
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
    <div id="event-top" className="min-h-dvh bg-[var(--surface-canvas)]">
      <TopNav viewer={viewer} />

      <main className="mx-auto w-full max-w-[960px] px-4 pt-4 pb-16 sm:px-6 md:pt-5">
        <div className="flex flex-col gap-6 md:grid md:grid-cols-[316px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-9 md:gap-y-5 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-10">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover src={event.coverImageUrl} alt={event.title} />
          </div>

          <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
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

            <EventAbout about={event.about} />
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
