import type { Metadata } from 'next';
import { EventAbout, EventCover, EventOverview } from '@/features/event/event-details';
import { EventSidebar } from '@/features/event/event-sidebar';
import { RegistrationCard } from '@/features/event/registration-card';
import { SiteHeader } from '@/features/navigation/site-header';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();

  return { title: event.title, description: event.presentedBy.description };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} eventTitle={event.title} discoverHref={event.featuredIn.href} />
      <main className="event-layout">
        <EventCover title={event.title} imageUrl={event.coverImageUrl} color={event.themeColor} />
        <article className="event-detail" aria-labelledby="event-title">
          <EventOverview
            title={event.title}
            featuredIn={event.featuredIn}
            schedule={event.schedule}
            venue={event.venue}
          />
          <RegistrationCard
            registration={event.registration}
            countdown={event.schedule.startsInLabel}
            ticket={ticket}
          />
          <EventAbout about={event.about} />
        </article>
        <EventSidebar
          community={event.presentedBy}
          hosts={event.hostedBy}
          going={event.going}
        />
      </main>
    </>
  );
}
