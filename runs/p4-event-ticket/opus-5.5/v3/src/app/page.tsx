import { PresentedByCard } from '@/features/community/components/presented-by-card';
import { AboutEvent } from '@/features/event/components/about-event';
import { EventCover } from '@/features/event/components/event-cover';
import { EventSummary } from '@/features/event/components/event-summary';
import { EventUtilityLinks } from '@/features/event/components/event-utility-links';
import { GoingList } from '@/features/event/components/going-list';
import { HostedBy } from '@/features/event/components/hosted-by';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { TicketPassDialog } from '@/features/ticket/components/ticket-pass-dialog';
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
        viewer={{
          name: viewer.name,
          avatarUrl: viewer.avatarUrl,
          clockDisplay: viewer.clockDisplay,
          unreadNotifications: viewer.unreadNotifications,
        }}
      />
      <main className="overflow-x-clip">
        {/*
          Below 768px the two column wrappers use `display: contents`, so their
          children join one flex column and `order-*` sets the task-first flow.
        */}
        <div className="mx-auto flex max-w-[1000px] flex-col gap-8 px-4 pt-6 pb-16 md:grid md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:items-start md:gap-x-8 md:px-6 md:pt-10 lg:grid-cols-[330px_minmax(0,580px)] lg:justify-center lg:gap-x-12">
          <div className="contents md:flex md:flex-col md:gap-6">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
              className="order-1"
            />
            <PresentedByCard community={event.presentedBy} className="order-5" />
            <HostedBy hosts={event.hostedBy} className="order-6" />
            <GoingList going={event.going} className="order-7" />
            <EventUtilityLinks className="order-8" />
          </div>

          <div className="contents md:flex md:flex-col md:gap-6">
            <EventSummary
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
              className="order-2"
            />
            <RegistrationCard
              registration={event.registration}
              startsInLabel={event.schedule.startsInLabel}
              calendarHref={CALENDAR_HREF}
              ticketPass={
                <TicketPassDialog
                  ticket={{
                    eventTitle: ticket.eventTitle,
                    attendeeName: ticket.attendeeName,
                    attendeeEmail: ticket.attendeeEmail,
                    qrCodeImageUrl: ticket.qrCodeImageUrl,
                  }}
                  triggerClassName="max-md:size-11"
                />
              }
              className="order-3"
            />
            <AboutEvent
              heading={event.about.heading}
              blocks={event.about.blocks}
              className="order-4"
            />
          </div>
        </div>
      </main>
    </>
  );
}
