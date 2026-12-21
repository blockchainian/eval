import { AboutEvent } from '@/features/event-detail/about-event';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeader } from '@/features/event-detail/event-header';
import { EventSidebarSections } from '@/features/event-detail/event-sidebar-sections';
import { RegistrationCard } from '@/features/event-detail/registration-card';
import { TopNav } from '@/features/navigation/top-nav';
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
      <TopNav
        viewer={{
          name: viewer.name,
          avatarUrl: viewer.avatarUrl,
          clockDisplay: viewer.clockDisplay,
          unreadNotifications: viewer.unreadNotifications,
        }}
      />

      <main className="mx-auto max-w-[980px] px-4 pt-6 pb-16 sm:px-6 lg:pt-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[280px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-12">
          <div className="md:col-start-1 md:row-start-1 md:self-start">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-start-1 md:row-span-2">
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />

            <RegistrationCard
              registration={event.registration}
              scheduleStartsInLabel={event.schedule.startsInLabel}
              ticket={{
                eventTitle: ticket.eventTitle,
                attendeeName: ticket.attendeeName,
                attendeeEmail: ticket.attendeeEmail,
                qrCodeImageUrl: ticket.qrCodeImageUrl,
              }}
            />

            <AboutEvent
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          <div className="md:col-start-1 md:row-start-2 md:self-start">
            <EventSidebarSections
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
