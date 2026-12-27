import type { Metadata } from 'next';
import { CommunitySummary } from '@/features/community/components/community-summary';
import { ContactHostDialog } from '@/features/event/components/contact-host-dialog';
import { EventAbout } from '@/features/event/components/event-about';
import { EventAttendees } from '@/features/event/components/event-attendees';
import { EventCover } from '@/features/event/components/event-cover';
import { EventHosts } from '@/features/event/components/event-hosts';
import { EventOverview } from '@/features/event/components/event-overview';
import { ReportEventDialog } from '@/features/event/components/report-event-dialog';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();

  return {
    title: event.title,
    description: `${event.title}, ${event.schedule.displayDate} at ${event.venue.name}, ${event.venue.city}.`,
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

      <main className="mx-auto grid max-w-[60rem] grid-cols-1 gap-x-8 px-4 pt-4 pb-16 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr]">
        <EventCover
          title={event.title}
          coverImageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="mt-8 min-w-0 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0">
          <EventOverview event={event} />

          <RegistrationCard
            registration={event.registration}
            ticket={ticket}
            startsInLabel={event.schedule.startsInLabel}
          />

          <EventAbout about={event.about} />
        </div>

        <aside className="mt-8 min-w-0 md:col-start-1 md:row-start-2 md:mt-[23px]">
          <CommunitySummary community={event.presentedBy} />
          <EventHosts hosts={event.hostedBy} />
          <EventAttendees going={event.going} />

          <div className="mt-5 flex flex-col items-start gap-[7px] max-md:gap-2">
            <ContactHostDialog />
            <ReportEventDialog />
          </div>
        </aside>
      </main>
    </>
  );
}
