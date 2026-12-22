import type { Metadata } from 'next';
import { PresentedBySection } from '@/features/community/presented-by-section';
import { AboutSection } from '@/features/event/about-section';
import { EventCover } from '@/features/event/event-cover';
import { EventHeading } from '@/features/event/event-heading';
import { GoingSection } from '@/features/event/going-section';
import { HostedBySection } from '@/features/event/hosted-by-section';
import { ContactHostDialog } from '@/features/event-support/contact-host-dialog';
import { ReportEventDialog } from '@/features/event-support/report-event-dialog';
import { SiteHeader } from '@/features/navigation/site-header';
import { RegistrationCard } from '@/features/registration/registration-card';
import { TicketPassDialog } from '@/features/ticket/ticket-pass-dialog';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { title, schedule, venue } = await fetchEventDetail();

  return {
    title,
    description: `${title} · ${schedule.displayDate} · ${venue.name}, ${venue.city}`,
  };
}

export default async function EventPage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />

      {/* DOM order is the mobile reading order; the grid moves the sidebar under the cover from md up. */}
      <main className="mx-auto grid max-w-[1008px] gap-x-8 gap-y-6 px-4 pt-4 pb-16 md:grid-cols-[270px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:px-6 md:pt-8 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-10">
        <EventCover
          title={event.title}
          coverImageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="relative flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeading
            title={event.title}
            featuredIn={event.featuredIn}
            schedule={event.schedule}
            venue={event.venue}
          />

          <RegistrationCard
            eventSlug={event.slug}
            registration={event.registration}
            startsInLabel={event.schedule.startsInLabel}
            ticketPassDialog={
              <TicketPassDialog
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
              />
            }
          />

          <AboutSection about={event.about} />
        </div>

        <aside
          aria-label="Community, hosts and guests"
          className="relative flex min-w-0 flex-col gap-5 md:col-start-1 md:row-start-2"
        >
          <PresentedBySection eventSlug={event.slug} community={event.presentedBy} />
          <HostedBySection hosts={event.hostedBy} />
          <GoingSection going={event.going} />

          <div className="flex flex-col items-start max-md:gap-2">
            <ContactHostDialog eventSlug={event.slug} />
            <ReportEventDialog eventSlug={event.slug} />
          </div>
        </aside>
      </main>
    </>
  );
}
