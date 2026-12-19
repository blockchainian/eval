import { CommunitySection } from '@/features/event-detail/components/community-section';
import { EventAbout } from '@/features/event-detail/components/event-about';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventGoing } from '@/features/event-detail/components/event-going';
import { EventHosts } from '@/features/event-detail/components/event-hosts';
import { EventLinks } from '@/features/event-detail/components/event-links';
import { EventSummary } from '@/features/event-detail/components/event-summary';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { SiteHeader } from '@/features/site-header/components/site-header';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

const CALENDAR_HREF = '/api/calendar';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([fetchViewer(), fetchEventDetail(), fetchEventTicket()]);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="mx-auto w-full max-w-[60rem] px-4 pt-2 pb-16 md:pt-4">
        {/* Mobile keeps DOM order (cover, details, card, about, sidebar); md+ moves the sidebar under the cover. */}
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,17.5rem)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6 lg:grid-cols-[330px_minmax(0,1fr)]">
          <EventCover
            title={event.title}
            coverImageUrl={event.coverImageUrl}
            themeColor={event.themeColor}
            className="md:col-start-1 md:row-start-1"
          />

          <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventSummary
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
              calendarHref={CALENDAR_HREF}
            />
            <EventAbout about={event.about} />
          </div>

          <aside aria-label="Community and hosts" className="flex min-w-0 flex-col gap-7 md:col-start-1 md:row-start-2">
            <CommunitySection community={event.presentedBy} />
            <EventHosts hosts={event.hostedBy} />
            <EventGoing going={event.going} />
            <EventLinks eventTitle={event.title} />
          </aside>
        </div>
      </main>
    </>
  );
}
