import type { Metadata } from 'next';
import { CommunityCard } from '@/features/community/components/community-card';
import { ContactHostDialog } from '@/features/event/components/contact-host-dialog';
import { EventAbout } from '@/features/event/components/event-about';
import { EventCover } from '@/features/event/components/event-cover';
import { EventHeader } from '@/features/event/components/event-header';
import { GoingSummary } from '@/features/event/components/going-summary';
import { HostList } from '@/features/event/components/host-list';
import { ReportEventDialog } from '@/features/event/components/report-event-dialog';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { TicketPassDialog } from '@/features/ticket/components/ticket-pass-dialog';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();

  return {
    title: event.title,
    description: `${event.schedule.displayDate}, ${event.schedule.displayTimeRange} at ${event.venue.name}, ${event.venue.city}`,
  };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />

      <main className="mx-auto grid w-full max-w-[976px] grid-cols-1 gap-x-8 px-4 pt-4 pb-16 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:px-6 lg:grid-cols-[330px_minmax(0,1fr)]">
        <EventCover
          title={event.title}
          coverImageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="min-w-0 max-md:mt-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeader
            title={event.title}
            featuredIn={event.featuredIn}
            schedule={event.schedule}
            venue={event.venue}
          />
          <RegistrationCard
            event={event}
            ticketPass={
              <TicketPassDialog
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
              />
            }
          />
          <EventAbout about={event.about} />
        </div>

        <div className="min-w-0 max-md:mt-10 md:col-start-1 md:row-start-2 md:mt-6">
          <CommunityCard eventSlug={event.slug} community={event.presentedBy} />
          <HostList hosts={event.hostedBy} />
          <GoingSummary going={event.going} />

          <div className="mt-[19px] flex flex-col items-start gap-2 md:gap-1">
            <ContactHostDialog eventSlug={event.slug} />
            <ReportEventDialog eventSlug={event.slug} />
          </div>
        </div>
      </main>
    </>
  );
}
