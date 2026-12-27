import { AboutEvent } from '@/features/event/about-event';
import { EventCover } from '@/features/event/event-cover';
import { EventHeading } from '@/features/event/event-heading';
import { EventSidebar } from '@/features/event/event-sidebar';
import { SiteHeader } from '@/features/event/site-header';
import { CommunityPanel } from '@/features/community/community-panel';
import { RegistrationCard } from '@/features/registration/registration-card';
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

      {/* Mobile order follows the DOM; from md up the sidebar moves under the cover. */}
      <main className="mx-auto grid w-full max-w-[60rem] grid-cols-1 gap-y-6 px-4 pt-4 pb-16 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr] md:gap-x-8">
        <div className="md:col-start-1 md:row-start-1">
          <EventCover title={event.title} coverImageUrl={event.coverImageUrl} />
        </div>

        <div className="flex min-w-0 flex-col md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeading
            title={event.title}
            featuredIn={event.featuredIn}
            schedule={event.schedule}
            venue={event.venue}
          />
          <RegistrationCard
            registration={event.registration}
            startsInLabel={event.schedule.startsInLabel}
            ticket={ticket}
          />
          <AboutEvent about={event.about} />
        </div>

        <aside className="flex min-w-0 flex-col md:col-start-1 md:row-start-2">
          <CommunityPanel community={event.presentedBy} />
          <EventSidebar hosts={event.hostedBy} going={event.going} />
        </aside>
      </main>
    </>
  );
}
