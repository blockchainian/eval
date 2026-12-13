import { AboutEvent } from '@/features/event-detail/components/about-event';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventHeader } from '@/features/event-detail/components/event-header';
import { EventUtilityLinks } from '@/features/event-detail/components/event-utility-links';
import { GoingSection } from '@/features/event-detail/components/going-section';
import { HostedBy } from '@/features/event-detail/components/hosted-by';
import { PresentedBy } from '@/features/event-detail/components/presented-by';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { SiteHeader } from '@/features/site-header/components/site-header';
import { TicketPassDialog } from '@/features/ticket-pass/components/ticket-pass-dialog';
import { WalletPassDialog } from '@/features/ticket-pass/components/wallet-pass-dialog';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { PageGrid } from '@/app/page-grid';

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
      <PageGrid
        cover={
          <EventCover src={event.coverImageUrl} title={event.title} themeColor={event.themeColor} />
        }
        main={
          <>
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />
            <RegistrationCard
              registration={event.registration}
              startsInLabel={event.schedule.startsInLabel}
              calendarHref="/api/calendar"
              ticketActions={
                <>
                  <TicketPassDialog
                    eventTitle={ticket.eventTitle}
                    attendeeName={ticket.attendeeName}
                    attendeeEmail={ticket.attendeeEmail}
                    qrCodeImageUrl={ticket.qrCodeImageUrl}
                  />
                  <WalletPassDialog
                    eventTitle={ticket.eventTitle}
                    checkInCode={ticket.checkInCode}
                    displayDate={event.schedule.displayDate}
                    displayTimeRange={event.schedule.displayTimeRange}
                    venueName={event.venue.name}
                    venueAddress={event.venue.address}
                  />
                </>
              }
            />
            <AboutEvent heading={event.about.heading} blocks={event.about.blocks} />
          </>
        }
        rail={
          <>
            <PresentedBy community={event.presentedBy} />
            <HostedBy hosts={event.hostedBy} />
            <GoingSection going={event.going} />
            <EventUtilityLinks hostNames={event.hostedBy.map((host) => host.name)} />
          </>
        }
      />
    </>
  );
}
