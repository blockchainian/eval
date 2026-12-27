import type { Metadata } from 'next';
import { CommunityProfile } from '@/features/community/components/community-profile';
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
    description: `${event.title}: ${event.schedule.displayDate} at ${event.venue.name}, ${event.venue.city}.`,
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

      <main className="mx-auto grid max-w-[960px] grid-cols-1 gap-x-8 gap-y-6 px-4 pt-4 pb-16 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr]">
        <EventCover event={event} />

        <div className="flex min-w-0 flex-col md:col-start-2 md:row-span-2 md:row-start-1">
          <EventOverview event={event} />
          <div className="mt-7 mb-6">
            <RegistrationCard
              registration={event.registration}
              ticket={ticket}
              startsInLabel={event.schedule.startsInLabel}
            />
          </div>
          <EventAbout about={event.about} />
        </div>

        <aside
          aria-label="Community, hosts, and guests"
          className="flex min-w-0 flex-col gap-[26px] md:col-start-1 md:row-start-2"
        >
          <CommunityProfile community={event.presentedBy} />
          <EventHosts hosts={event.hostedBy} />
          <EventAttendees going={event.going} />
          <div className="-mt-1 flex flex-col items-start gap-2">
            <ContactHostDialog />
            <ReportEventDialog />
          </div>
        </aside>
      </main>
    </>
  );
}
