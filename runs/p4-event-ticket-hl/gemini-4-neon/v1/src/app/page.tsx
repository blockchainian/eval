import { CommunitySection } from '@/features/event-detail/community-section';
import { EventAbout } from '@/features/event-detail/event-about';
import { EventCover } from '@/features/event-detail/event-cover';
import { EventHeader } from '@/features/event-detail/event-header';
import { HostsAndGoingSection } from '@/features/event-detail/hosts-and-going-section';
import { TopNav } from '@/features/navigation/top-nav';
import { RegistrationCard } from '@/features/registration/registration-card';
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
    <div id="top" className="min-h-dvh bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <TopNav viewer={viewer} />

      <main className="mx-auto w-full max-w-[976px] px-4 pt-3 pb-16 sm:px-6 md:pt-4">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[330px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-9 md:gap-y-5">
          <div className="order-1 md:col-start-1 md:row-start-1">
            <EventCover
              coverImageUrl={event.coverImageUrl}
              title={event.title}
              themeColor={event.themeColor}
            />
          </div>

          <div className="order-2 flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventHeader event={event} />
            <RegistrationCard
              registration={event.registration}
              ticket={ticket}
              startsInLabel={event.schedule.startsInLabel}
            />
            <EventAbout about={event.about} />
          </div>

          <aside
            aria-label="Event community and attendees"
            className="order-3 flex min-w-0 flex-col gap-6 md:col-start-1 md:row-start-2"
          >
            <CommunitySection community={event.presentedBy} />
            <HostsAndGoingSection
              hostedBy={event.hostedBy}
              going={event.going}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
