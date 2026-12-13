import { TopNavbar } from '@/components/layout/top-navbar';
import { AboutEvent } from '@/features/event-detail/components/about-event';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventHeader } from '@/features/event-detail/components/event-header';
import { EventUtilityLinks } from '@/features/event-detail/components/event-utility-links';
import { GoingSection } from '@/features/event-detail/components/going-section';
import { HostedBySection } from '@/features/event-detail/components/hosted-by-section';
import { PresentedBySection } from '@/features/event-detail/components/presented-by-section';
import { RegistrationCard } from '@/features/event-detail/components/registration-card';
import { TicketPassTrigger } from '@/features/ticket-pass/components/ticket-pass-trigger';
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
    <div className="min-h-dvh bg-[#f3f5f7] text-[#131517]">
      <TopNavbar viewer={viewer} eventTitle={event.title} />

      <main className="mx-auto max-w-[980px] px-4 pt-6 pb-16 sm:px-6 md:pt-8 lg:pt-9 lg:pb-20">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[280px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-10 md:gap-y-7 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-12">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="min-w-0 space-y-6 md:col-start-2 md:row-start-1 md:row-span-2">
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />

            <RegistrationCard
              event={event}
              checkInCode={ticket.checkInCode}
              ticketTrigger={<TicketPassTrigger ticket={ticket} />}
            />

            <AboutEvent about={event.about} />
          </div>

          <aside
            aria-label="Community and attendees"
            className="min-w-0 space-y-5 md:col-start-1 md:row-start-2"
          >
            <PresentedBySection community={event.presentedBy} />
            <HostedBySection hosts={event.hostedBy} />
            <GoingSection going={event.going} />
            <EventUtilityLinks />
          </aside>
        </div>
      </main>
    </div>
  );
}
