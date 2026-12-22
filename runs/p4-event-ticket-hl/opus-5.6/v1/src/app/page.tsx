import type { Metadata } from 'next';
import { CommunitySummary } from '@/features/community/components/community-summary';
import { ContactHostDialog } from '@/features/event/components/contact-host-dialog';
import { EventAbout } from '@/features/event/components/event-about';
import { EventAttendees } from '@/features/event/components/event-attendees';
import { EventCover } from '@/features/event/components/event-cover';
import { EventHeading } from '@/features/event/components/event-heading';
import { EventHosts } from '@/features/event/components/event-hosts';
import { ReportEventDialog } from '@/features/event/components/report-event-dialog';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { title, schedule, venue } = await fetchEventDetail();

  return {
    title,
    description: `${title}: ${schedule.displayDate} at ${venue.name}, ${venue.city}.`,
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

      {/* DOM order is the mobile order; the wide layout moves the sidebar under the cover. */}
      <main className="mx-auto grid max-w-[976px] gap-x-8 gap-y-6 px-4 pt-3 pb-16 md:grid-cols-[330fr_566fr] md:grid-rows-[auto_1fr] md:px-6 lg:pt-4">
        <EventCover
          eventTitle={event.title}
          coverImageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeading event={event} />
          <div className="mt-6 mb-6">
            <RegistrationCard
              eventSlug={event.slug}
              startsInLabel={event.schedule.startsInLabel}
              registration={event.registration}
              ticket={ticket}
            />
          </div>
          <EventAbout about={event.about} />
        </div>

        <div className="grid min-w-0 content-start gap-6 md:col-start-1">
          <CommunitySummary eventSlug={event.slug} community={event.presentedBy} />
          <EventHosts hosts={event.hostedBy} />
          <EventAttendees going={event.going} />
          <div className="grid justify-items-start gap-2">
            <ContactHostDialog eventSlug={event.slug} />
            <ReportEventDialog eventSlug={event.slug} />
          </div>
        </div>
      </main>
    </>
  );
}
