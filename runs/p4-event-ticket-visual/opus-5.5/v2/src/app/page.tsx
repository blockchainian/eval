import { CommunitySection } from '@/features/event/components/community-section';
import { EventAbout } from '@/features/event/components/event-about';
import { EventCover } from '@/features/event/components/event-cover';
import { EventGoing } from '@/features/event/components/event-going';
import { EventHeading } from '@/features/event/components/event-heading';
import { EventHosts } from '@/features/event/components/event-hosts';
import { EventSupportLinks } from '@/features/event/components/event-support-links';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

const CALENDAR_HREF = '/api/calendar';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader
        viewerName={viewer.name}
        viewerAvatarUrl={viewer.avatarUrl}
        clockDisplay={viewer.clockDisplay}
        unreadNotifications={viewer.unreadNotifications}
      />

      {/*
        Mobile: the two column wrappers use `display: contents`, so `order` sets the
        task-first sequence: cover, heading, registration, about, community details.
      */}
      <main className="mx-auto flex w-full max-w-[976px] flex-col gap-6 px-4 pt-3 pb-16 md:flex-row md:gap-8 md:px-6 md:pt-4">
        <div className="contents md:flex md:w-[280px] md:shrink-0 md:flex-col md:gap-7 lg:w-[330px]">
          <div className="order-1 md:order-none">
            <EventCover src={event.coverImageUrl} title={event.title} themeColor={event.themeColor} />
          </div>
          <div className="order-5 flex flex-col gap-6 md:order-none">
            <CommunitySection community={event.presentedBy} />
            <EventHosts hosts={event.hostedBy} />
            <EventGoing going={event.going} />
            <EventSupportLinks eventTitle={event.title} />
          </div>
        </div>

        <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-6">
          <div className="order-2 md:order-none">
            <EventHeading
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />
          </div>
          <div className="order-3 md:order-none">
            <RegistrationCard
              eventTitle={event.title}
              startsInLabel={event.schedule.startsInLabel}
              calendarHref={CALENDAR_HREF}
              registration={event.registration}
              ticket={ticket}
            />
          </div>
          <div className="order-4 md:order-none">
            <EventAbout heading={event.about.heading} blocks={event.about.blocks} />
          </div>
        </div>
      </main>
    </>
  );
}
