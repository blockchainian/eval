import { EventAbout } from '@/features/event/event-about';
import { EventCover } from '@/features/event/event-cover';
import { EventHeader } from '@/features/event/event-header';
import { CommunitySidebar } from '@/features/community/community-sidebar';
import { SiteHeader } from '@/features/navigation/site-header';
import { RegistrationCard } from '@/features/registration/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([fetchViewer(), fetchEventDetail(), fetchEventTicket()]);

  return (
    <>
      <SiteHeader
        clockDisplay={viewer.clockDisplay}
        unreadNotifications={viewer.unreadNotifications}
        viewerName={viewer.name}
        viewerAvatarUrl={viewer.avatarUrl}
      />

      {/* DOM order is the mobile order; the grid moves the cover and sidebar into the left column */}
      <main className="mx-auto grid w-full max-w-[960px] grid-cols-1 gap-6 px-4 pt-4 pb-16 md:grid-cols-[330px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6">
        <div className="md:col-start-1 md:row-start-1">
          <EventCover coverImageUrl={event.coverImageUrl} eventTitle={event.title} />
        </div>

        <div className="flex min-w-0 flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeader title={event.title} featuredIn={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <RegistrationCard registration={event.registration} ticket={ticket} startsInLabel={event.schedule.startsInLabel} />
          <div className="mt-2">
            <EventAbout heading={event.about.heading} blocks={event.about.blocks} />
          </div>
        </div>

        <div className="min-w-0 md:col-start-1 md:row-start-2">
          <CommunitySidebar event={event} />
        </div>
      </main>
    </>
  );
}
