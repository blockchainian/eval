import { AboutEventSection } from '@/features/event-detail/components/about-event-section';
import { EventCover } from '@/features/event-detail/components/event-cover';
import { EventHeader } from '@/features/event-detail/components/event-header';
import { GoingSection } from '@/features/event-detail/components/going-section';
import { HostedBySection } from '@/features/event-detail/components/hosted-by-section';
import { PresentedByCard } from '@/features/event-detail/components/presented-by-card';
import { RegistrationCard } from '@/features/event-detail/components/registration-card';
import { TopNav } from '@/features/event-detail/components/top-nav';
import { UtilityLinks } from '@/features/event-detail/components/utility-links';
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
    <div className="min-h-dvh bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      <TopNav viewer={viewer} />

      <main className="mx-auto max-w-[980px] px-4 pt-6 pb-16 sm:px-6 md:pt-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[280px_minmax(0,1fr)] md:items-start md:gap-8 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-12">
          <div className="contents md:flex md:flex-col md:gap-6">
            <div className="order-1 md:order-none">
              <EventCover
                title={event.title}
                coverImageUrl={event.coverImageUrl}
                themeColor={event.themeColor}
              />
            </div>

            <div className="order-5 flex flex-col gap-6 md:order-none">
              <PresentedByCard community={event.presentedBy} />
              <HostedBySection hosts={event.hostedBy} />
              <GoingSection going={event.going} />
              <UtilityLinks eventTitle={event.title} />
            </div>
          </div>

          <div className="contents md:flex md:flex-col md:gap-6">
            <div className="order-2 md:order-none">
              <EventHeader
                title={event.title}
                featuredIn={event.featuredIn}
                schedule={event.schedule}
                venue={event.venue}
              />
            </div>

            <div className="order-3 md:order-none">
              <RegistrationCard
                eventTitle={event.title}
                startsInLabel={event.schedule.startsInLabel}
                registration={event.registration}
                ticket={ticket}
              />
            </div>

            <div className="order-4 md:order-none">
              <AboutEventSection
                heading={event.about.heading}
                blocks={event.about.blocks}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
