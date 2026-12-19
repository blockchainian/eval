import { AboutSection } from '@/features/event/components/about-section';
import { EventCover } from '@/features/event/components/event-cover';
import { EventHero } from '@/features/event/components/event-hero';
import { EventUtilityLinks } from '@/features/event/components/event-utility-links';
import { GoingSection } from '@/features/event/components/going-section';
import { HostedBySection } from '@/features/event/components/hosted-by-section';
import { PresentedBySection } from '@/features/event/components/presented-by-section';
import { RegistrationCard } from '@/features/event/components/registration-card';
import { SiteHeader } from '@/features/navigation/components/site-header';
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
      <main className="mx-auto w-full max-w-[1000px] px-4 pt-4 pb-16 sm:px-6 md:pt-6 lg:pt-8">
        {/*
          Mobile: both columns use `display: contents`, so every section becomes a
          flex item of <main>'s grid wrapper and `order-*` produces the task-first flow.
          Tablet and up: the columns are real two-column tracks.
        */}
        <div className="flex flex-col gap-6 md:grid md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] md:items-start md:gap-x-8 lg:grid-cols-[330px_minmax(0,590px)] lg:justify-center lg:gap-x-12">
          <div className="contents md:flex md:flex-col md:gap-6">
            <div className="order-1 md:order-none">
              <EventCover
                coverImageUrl={event.coverImageUrl}
                themeColor={event.themeColor}
                title={event.title}
              />
            </div>
            <div className="order-5 md:order-none">
              <PresentedBySection community={event.presentedBy} />
            </div>
            <div className="order-6 md:order-none">
              <HostedBySection hosts={event.hostedBy} />
            </div>
            <div className="order-7 md:order-none">
              <GoingSection going={event.going} />
            </div>
            <div className="order-8 md:order-none">
              <EventUtilityLinks />
            </div>
          </div>

          <div className="contents md:flex md:min-w-0 md:flex-col md:gap-6">
            <div className="order-2 md:order-none">
              <EventHero
                title={event.title}
                featuredIn={event.featuredIn}
                schedule={event.schedule}
                venue={event.venue}
              />
            </div>
            <div className="order-3 md:order-none">
              <RegistrationCard
                registration={event.registration}
                startsInLabel={event.schedule.startsInLabel}
                ticket={ticket}
              />
            </div>
            <div className="order-4 md:order-none">
              <AboutSection about={event.about} />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
