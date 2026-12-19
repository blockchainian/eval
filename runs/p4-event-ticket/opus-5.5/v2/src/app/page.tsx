import { PresentedBy } from '@/features/community/components/presented-by';
import { AboutEvent } from '@/features/event/components/about-event';
import { EventCover } from '@/features/event/components/event-cover';
import { EventSummary } from '@/features/event/components/event-summary';
import { EventUtilityLinks } from '@/features/event/components/event-utility-links';
import { GoingAttendees } from '@/features/event/components/going-attendees';
import { HostedBy } from '@/features/event/components/hosted-by';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { SiteHeader } from '@/features/site-header/components/site-header';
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
      <main className="overflow-x-clip pb-16">
        <div className="mx-auto grid max-w-[1008px] grid-cols-1 gap-y-6 px-4 pt-2 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6 md:px-6 md:pt-6 lg:grid-cols-[330px_minmax(0,590px)] lg:gap-x-14">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventSummary
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />
            <RegistrationCard
              registration={{
                status: event.registration.status,
                attendeeName: event.registration.attendeeName,
                attendeeEmail: event.registration.attendeeEmail,
                attendeeAvatarUrl: event.registration.attendeeAvatarUrl,
                confirmationMessage: event.registration.confirmationMessage,
                readiness: event.registration.readiness,
              }}
              ticket={{
                eventTitle: ticket.eventTitle,
                attendeeName: ticket.attendeeName,
                attendeeEmail: ticket.attendeeEmail,
                qrCodeImageUrl: ticket.qrCodeImageUrl,
              }}
              startsInLabel={event.schedule.startsInLabel}
              calendarHref={CALENDAR_HREF}
            />
            <AboutEvent heading={event.about.heading} blocks={event.about.blocks} />
          </div>

          <div className="flex min-w-0 flex-col gap-6 md:col-start-1 md:row-start-2 md:self-start">
            <PresentedBy
              name={event.presentedBy.name}
              logoUrl={event.presentedBy.logoUrl}
              description={event.presentedBy.description}
              websiteUrl={event.presentedBy.websiteUrl}
              isSubscribed={event.presentedBy.isSubscribed}
            />
            <HostedBy hosts={event.hostedBy} />
            <GoingAttendees
              totalCount={event.going.totalCount}
              featured={event.going.featured}
              summaryText={event.going.summaryText}
            />
            <EventUtilityLinks />
          </div>
        </div>
      </main>
    </>
  );
}
