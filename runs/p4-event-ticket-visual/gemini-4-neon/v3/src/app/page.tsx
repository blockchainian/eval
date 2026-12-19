import { EventAbout } from '@/features/event-detail/components/event-about';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventHeader } from '@/features/event-detail/components/event-header';
import { EventSidebar } from '@/features/event-detail/components/event-sidebar';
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
    <div id="event-top" className="min-h-dvh bg-[#f3f5f7]">
      <TopNav viewer={viewer} />

      <main className="mx-auto w-full max-w-[940px] px-4 pt-3 pb-16 sm:px-6 md:pt-4">
        <div className="grid grid-cols-1 gap-7 md:grid-cols-[300px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-9 md:gap-y-6 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-11">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />
            <RegistrationCard event={event} ticket={ticket} />
            <EventAbout about={event.about} />
          </div>

          <div className="min-w-0 md:col-start-1 md:row-start-2">
            <EventSidebar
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
