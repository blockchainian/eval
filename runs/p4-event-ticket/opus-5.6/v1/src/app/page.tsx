import type { Metadata } from 'next';
import { CommunityCard } from '@/features/community/components/community-card';
import { EventAbout } from '@/features/event/components/event-about';
import { EventCover } from '@/features/event/components/event-cover';
import { EventGoing } from '@/features/event/components/event-going';
import { EventHeadline } from '@/features/event/components/event-headline';
import { EventHosts } from '@/features/event/components/event-hosts';
import { EventLogistics } from '@/features/event/components/event-logistics';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { ContactHostDialog } from '@/features/support/components/contact-host-dialog';
import { ReportEventDialog } from '@/features/support/components/report-event-dialog';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();

  return {
    title: event.title,
    description: `${event.schedule.displayDate}, ${event.venue.name}, ${event.venue.city}`,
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

      <main className="mx-auto grid max-w-[960px] grid-cols-1 gap-x-8 px-4 pt-4 pb-16 md:grid-cols-[280px_minmax(0,1fr)] md:grid-rows-[auto_1fr] lg:grid-cols-[330px_minmax(0,1fr)]">
        <EventCover
          title={event.title}
          imageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="min-w-0 max-md:mt-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeadline title={event.title} featuredIn={event.featuredIn} />
          <EventLogistics schedule={event.schedule} venue={event.venue} />
          <RegistrationCard
            registration={event.registration}
            ticket={ticket}
            startsInLabel={event.schedule.startsInLabel}
          />
          <EventAbout about={event.about} />
        </div>

        <aside
          aria-label="Event organizers and guests"
          className="relative min-w-0 max-md:mt-8 md:col-start-1 md:row-start-2 md:mt-[23px]"
        >
          <CommunityCard community={event.presentedBy} />
          <EventHosts hosts={event.hostedBy} />
          <EventGoing going={event.going} />

          <div className="mt-[21px] flex flex-col items-start gap-2">
            <ContactHostDialog />
            <ReportEventDialog />
          </div>
        </aside>
      </main>
    </>
  );
}
