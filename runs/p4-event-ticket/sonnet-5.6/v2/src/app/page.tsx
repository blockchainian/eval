import { CommunitySidebar } from '@/features/community/community-sidebar';
import { EventAbout } from '@/features/event/event-about';
import { EventCover } from '@/features/event/event-cover';
import { EventHeader } from '@/features/event/event-header';
import { SiteHeader } from '@/features/navigation/site-header';
import { RegistrationCard } from '@/features/registration/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />

      {/* DOM order is the mobile order; the grid moves the sidebar under the cover from md up. */}
      <main className="mx-auto grid w-full max-w-[960px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pt-4 pb-16 md:grid-cols-[260px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-8">
        <div className="md:col-start-1 md:row-start-1">
          <EventCover coverImageUrl={event.coverImageUrl} title={event.title} />
        </div>

        <div className="flex flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeader
            title={event.title}
            featuredIn={event.featuredIn}
            schedule={event.schedule}
            venue={event.venue}
          />
          <RegistrationCard
            registration={event.registration}
            ticket={ticket}
            startsInLabel={event.schedule.startsInLabel}
          />
          <div className="mt-2">
            <EventAbout about={event.about} />
          </div>
        </div>

        <div className="md:col-start-1 md:row-start-2">
          <CommunitySidebar
            community={event.presentedBy}
            hosts={event.hostedBy}
            going={event.going}
          />
        </div>
      </main>
    </>
  );
}
