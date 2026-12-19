import { EventAbout } from '@/features/event-detail/event-about';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeader } from '@/features/event-detail/event-header';
import { EventSidebar } from '@/features/event-detail/event-sidebar';
import { EventTopNav } from '@/features/event-detail/event-top-nav';
import { RegistrationCard } from '@/features/event-detail/registration-card';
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
    <div id="top" className="min-h-dvh">
      <EventTopNav viewer={viewer} />

      <main className="mx-auto max-w-[940px] px-4 pt-3 pb-16 md:px-6 md:pt-4">
        <div className="grid grid-cols-1 gap-7 md:grid-cols-[300px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-10 md:gap-y-6 lg:grid-cols-[330px_minmax(0,1fr)]">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              coverImageUrl={event.coverImageUrl}
              title={event.title}
              themeColor={event.themeColor}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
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

            <EventAbout about={event.about} />
          </div>

          <div className="md:col-start-1 md:row-start-2">
            <EventSidebar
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
