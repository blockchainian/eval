import { AboutEvent } from '@/features/event/components/about-event';
import { EventCover } from '@/features/event/components/event-cover';
import { EventSidebar } from '@/features/event/components/event-sidebar';
import { EventSummary } from '@/features/event/components/event-summary';
import { RegistrationCard } from '@/features/event/components/registration-card';
import { SiteHeader } from '@/features/event/components/site-header';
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
      <main className="mx-auto w-full max-w-[960px] px-4 pt-2 pb-16 md:pt-4">
        <div className="flex flex-col gap-8 md:grid md:grid-cols-[280px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-6 lg:grid-cols-[330px_minmax(0,1fr)]">
          <div className="md:col-start-1 md:row-start-1">
            <EventCover src={event.coverImageUrl} title={event.title} themeColor={event.themeColor} />
          </div>

          <div className="flex min-w-0 flex-col gap-7 md:col-start-2 md:row-span-2 md:row-start-1">
            <EventSummary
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
            <AboutEvent heading={event.about.heading} blocks={event.about.blocks} />
          </div>

          <aside aria-label="Event organizers" className="md:col-start-1 md:row-start-2">
            <EventSidebar
              presentedBy={event.presentedBy}
              hostedBy={event.hostedBy}
              going={event.going}
            />
          </aside>
        </div>
      </main>
    </>
  );
}
