import { AboutEventSection } from '@/features/event-overview/about-event-section';
import { CommunityCard } from '@/features/event-overview/community-card';
import { EventCover } from '@/features/event-overview/event-cover';
import { EventHeader } from '@/features/event-overview/event-header';
import { EventUtilityLinks } from '@/features/event-overview/event-utility-links';
import { GoingSummary } from '@/features/event-overview/going-summary';
import { HostList } from '@/features/event-overview/host-list';
import { TopNavBar } from '@/features/navigation/top-nav-bar';
import { RegistrationCard } from '@/features/registration/registration-card';
import {
  fetchEventDetail,
  fetchEventTicket,
  fetchViewer,
} from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function EventDetailPage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <div className="min-h-dvh overflow-x-clip bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <TopNavBar viewer={viewer} />

      <main className="mx-auto w-full max-w-[980px] px-4 pt-5 pb-16 sm:px-6 lg:px-8 lg:pt-8">
        <div className="grid grid-cols-1 gap-y-6 md:grid-cols-[270px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-8 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-10">
          {/* Event Cover: first on mobile, top of left rail on tablet/desktop */}
          <div className="md:col-start-1 md:row-start-1">
            <EventCover
              coverImageUrl={event.coverImageUrl}
              title={event.title}
              themeColor={event.themeColor}
            />
          </div>

          {/* Primary Event Column: second on mobile, full right column on tablet/desktop */}
          <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventHeader event={event} />

            <RegistrationCard
              slug={event.slug}
              eventTitle={event.title}
              scheduleStartsInLabel={event.schedule.startsInLabel}
              registration={event.registration}
              ticket={ticket}
            />

            <AboutEventSection about={event.about} />
          </div>

          {/* Secondary Metadata Column: below About Event on mobile, below Cover on tablet/desktop */}
          <aside className="flex min-w-0 flex-col gap-5 md:col-start-1 md:row-start-2">
            <CommunityCard slug={event.slug} community={event.presentedBy} />
            <HostList hosts={event.hostedBy} />
            <GoingSummary going={event.going} />
            <EventUtilityLinks slug={event.slug} />
          </aside>
        </div>
      </main>
    </div>
  );
}
