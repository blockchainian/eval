import { EventAbout } from '@/features/event/event-about';
import { EventCover } from '@/features/event/event-cover';
import { EventHeading } from '@/features/event/event-heading';
import { EventSidebar } from '@/features/event/event-sidebar';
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

      {/* DOM order is the mobile task order; the grid rebuilds two columns from md up. */}
      <main className="mx-auto grid w-full max-w-[60rem] grid-cols-1 gap-y-6 px-4 pt-4 pb-16 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-8">
        <div className="md:col-start-1 md:row-start-1">
          <EventCover title={event.title} coverImageUrl={event.coverImageUrl} />
        </div>

        <div className="flex min-w-0 flex-col md:col-start-2 md:row-span-2 md:row-start-1">
          <EventHeading event={event} />

          <div className="mt-6">
            <RegistrationCard
              registration={event.registration}
              ticket={ticket}
              startsInLabel={event.schedule.startsInLabel}
            />
          </div>

          <div className="mt-8 md:mt-6">
            <EventAbout about={event.about} />
          </div>
        </div>

        <div className="min-w-0 md:col-start-1 md:row-start-2">
          <EventSidebar
            community={event.presentedBy}
            hosts={event.hostedBy}
            going={event.going}
          />
        </div>
      </main>
    </>
  );
}
