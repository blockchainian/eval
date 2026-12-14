import { AboutEventSection } from '@/features/event-detail/about-event-section';
import { CommunityCard } from '@/features/event-detail/community-card';
import { ContactHostDialog } from '@/features/event-detail/contact-host-dialog';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeader } from '@/features/event-detail/event-header';
import { GoingSection } from '@/features/event-detail/going-section';
import { HostsSection } from '@/features/event-detail/hosts-section';
import { RegistrationCard } from '@/features/event-detail/registration-card';
import { ReportEventDialog } from '@/features/event-detail/report-event-dialog';
import { TopNav } from '@/features/event-detail/top-nav';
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
    <div id="top" className="min-h-dvh overflow-x-clip bg-[var(--surface-canvas)]">
      <TopNav viewer={viewer} />

      <main className="mx-auto max-w-[940px] px-4 pt-5 pb-20 sm:px-6 md:pt-8">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[290px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-10 md:gap-y-0 lg:grid-cols-[330px_minmax(0,1fr)]">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              title={event.title}
              coverImageUrl={event.coverImageUrl}
              themeColor={event.themeColor}
            />
          </div>

          <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventHeader
              title={event.title}
              featuredIn={event.featuredIn}
              schedule={event.schedule}
              venue={event.venue}
            />

            <RegistrationCard
              eventSlug={event.slug}
              eventTitle={event.title}
              startsInLabel={event.schedule.startsInLabel}
              registration={event.registration}
              ticket={ticket}
            />

            <AboutEventSection
              heading={event.about.heading}
              blocks={event.about.blocks}
            />
          </div>

          <aside
            aria-label="Community and attendees"
            className="min-w-0 md:col-start-1 md:row-start-2"
          >
            <CommunityCard
              eventSlug={event.slug}
              community={event.presentedBy}
            />

            <HostsSection hosts={event.hostedBy} />

            <GoingSection going={event.going} />

            <div className="mt-6 flex flex-col items-start gap-2 md:gap-2.5">
              <ContactHostDialog
                eventSlug={event.slug}
                eventTitle={event.title}
              />
              <ReportEventDialog
                eventSlug={event.slug}
                eventTitle={event.title}
              />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
