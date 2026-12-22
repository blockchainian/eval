import type { Metadata } from 'next';
import { CommunityCard } from '@/features/community/components/community-card';
import { AboutEvent } from '@/features/event/components/about-event';
import { ContactHostDialog } from '@/features/event/components/contact-host-dialog';
import { EventCover } from '@/features/event/components/event-cover';
import { EventSummary } from '@/features/event/components/event-summary';
import { GoingSection } from '@/features/event/components/going-section';
import { HostedBySection } from '@/features/event/components/hosted-by-section';
import { ReportEventDialog } from '@/features/event/components/report-event-dialog';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { TicketDialog } from '@/features/ticket/components/ticket-dialog';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { title, schedule, venue } = await fetchEventDetail();

  return {
    title,
    description: `${title}: ${schedule.displayDate} at ${venue.name}, ${venue.city}.`,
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

      {/* DOM order is the mobile order; the grid moves the details into the left rail. */}
      <main className="mx-auto grid w-full max-w-[1028px] grid-cols-[minmax(0,1fr)] gap-y-6 px-4 pt-4 pb-16 md:grid-cols-[260px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:px-6 md:pt-8 lg:grid-cols-[330px_minmax(0,590px)] lg:justify-between lg:gap-x-12">
        <EventCover
          title={event.title}
          coverImageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventSummary
            title={event.title}
            featuredIn={event.featuredIn}
            schedule={event.schedule}
            venue={event.venue}
          />

          <RegistrationCard
            registration={event.registration}
            startsInLabel={event.schedule.startsInLabel}
            ticketDialog={<TicketDialog ticket={ticket} />}
          />

          <AboutEvent heading={event.about.heading} blocks={event.about.blocks} />
        </div>

        <aside
          aria-label="Event organizers and attendees"
          className="flex min-w-0 flex-col gap-5 md:col-start-1 md:row-start-2"
        >
          <CommunityCard community={event.presentedBy} />
          <HostedBySection hosts={event.hostedBy} />
          <GoingSection going={event.going} />

          <div className="flex flex-col items-start gap-2 border-t border-subtle pt-4 md:gap-1.5">
            <ContactHostDialog />
            <ReportEventDialog />
          </div>
        </aside>
      </main>
    </>
  );
}
