import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { CommunityPresenter } from '@/features/community/components/community-presenter';
import { EventAbout } from '@/features/event/components/event-about';
import { EventCover } from '@/features/event/components/event-cover';
import { EventFeedbackLinks } from '@/features/event/components/event-feedback-links';
import { EventGoing } from '@/features/event/components/event-going';
import { EventHosts } from '@/features/event/components/event-hosts';
import { EventSummary } from '@/features/event/components/event-summary';
import { SiteHeader } from '@/features/navigation/components/site-header';
import { RegistrationCard } from '@/features/registration/components/registration-card';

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

      <main className="mx-auto grid max-w-[976px] gap-x-8 gap-y-6 px-4 pt-3 pb-16 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr] md:px-6">
        <EventCover
          title={event.title}
          coverImageUrl={event.coverImageUrl}
          themeColor={event.themeColor}
        />

        <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
          <EventSummary event={event} />
          <RegistrationCard
            registration={event.registration}
            startsInLabel={event.schedule.startsInLabel}
            ticket={ticket}
          />
          <EventAbout about={event.about} />
        </div>

        <div className="min-w-0">
          <CommunityPresenter community={event.presentedBy} />
          <EventHosts hosts={event.hostedBy} />
          <EventGoing going={event.going} />
          <EventFeedbackLinks />
        </div>
      </main>
    </>
  );
}
