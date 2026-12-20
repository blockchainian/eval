import { AboutEvent } from '@/features/event-detail/about-event';
import { CommunitySidebar } from '@/features/event-detail/community-sidebar';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeader } from '@/features/event-detail/event-header';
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
    <div id="top" className="min-h-dvh overflow-x-clip bg-[#f3f5f7] text-[#131517]">
      <TopNav viewer={viewer} />

      <main className="mx-auto w-full max-w-[960px] px-4 pt-4 pb-16 md:max-w-[928px] md:px-0 md:pt-4">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[330px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-0">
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

            <RegistrationCard event={event} ticket={ticket} />

            <AboutEvent
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          <div className="md:col-start-1 md:row-start-2">
            <CommunitySidebar
              eventSlug={event.slug}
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
