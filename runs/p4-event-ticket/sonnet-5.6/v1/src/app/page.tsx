import { AboutEvent } from '@/features/event/about-event';
import { EventCover } from '@/features/event/event-cover';
import { EventHeading } from '@/features/event/event-heading';
import { GoingGuests } from '@/features/event/going-guests';
import { HostedBy } from '@/features/event/hosted-by';
import { PresentedBy } from '@/features/event/presented-by';
import { EventFeedbackLinks } from '@/features/event-feedback/event-feedback-links';
import { TopNavigation } from '@/features/navigation/top-navigation';
import { RegistrationCard } from '@/features/registration/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([fetchViewer(), fetchEventDetail(), fetchEventTicket()]);

  return (
    <>
      <TopNavigation viewer={viewer} />

      {/* Below 1024px both columns dissolve so the order classes give a task-first single column. */}
      <main className="mx-auto flex w-full max-w-[640px] flex-col gap-6 px-4 py-6 md:px-6 lg:grid lg:max-w-[1000px] lg:grid-cols-[330px_minmax(0,1fr)] lg:items-start lg:gap-12 lg:py-8">
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <div className="order-1">
            <EventCover event={event} />
          </div>
          <div className="order-5">
            <PresentedBy event={event} />
          </div>
          <div className="order-6">
            <HostedBy event={event} />
          </div>
          <div className="order-7">
            <GoingGuests event={event} />
          </div>
          <div className="order-8">
            <EventFeedbackLinks />
          </div>
        </div>

        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <div className="order-2">
            <EventHeading event={event} />
          </div>
          <div className="order-3">
            <RegistrationCard
              registration={event.registration}
              startsInLabel={event.schedule.startsInLabel}
              ticket={ticket}
            />
          </div>
          <div className="order-4">
            <AboutEvent event={event} />
          </div>
        </div>
      </main>
    </>
  );
}
