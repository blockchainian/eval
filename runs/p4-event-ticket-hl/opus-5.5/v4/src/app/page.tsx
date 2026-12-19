import Image from 'next/image';
import { CommunityPanel } from '@/features/community/community-panel';
import { EventAbout } from '@/features/event/event-about';
import { EventHeader } from '@/features/event/event-header';
import { EventPeople } from '@/features/event/event-people';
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
      <main className="mx-auto w-full max-w-[60rem] px-4 pt-3 pb-20 md:pt-[15px]">
        {/*
          Below 768px the two columns use `display: contents`, so their sections
          join one flex column and `order` gives the task-first sequence.
        */}
        <div className="flex flex-col gap-8 md:flex-row">
          <div className="contents md:flex md:w-[280px] md:shrink-0 md:flex-col md:gap-[23px] lg:w-[330px]">
            <div data-section="cover" className="order-1">
              <Image
                src={event.coverImageUrl}
                alt={`${event.title} cover`}
                width={658}
                height={658}
                preload
                fetchPriority="high"
                sizes="(min-width: 1024px) 330px, (min-width: 768px) 280px, calc(100vw - 2rem)"
                className="aspect-square w-full rounded-xl object-cover"
                style={{ boxShadow: `0 16px 60px -10px ${event.themeColor}6e` }}
              />
            </div>
            <div data-section="community" className="order-5 flex flex-col gap-[23px]">
              <CommunityPanel community={event.presentedBy} />
              <EventPeople hosts={event.hostedBy} going={event.going} />
            </div>
          </div>

          <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-[23px]">
            <div data-section="header" className="order-2">
              <EventHeader
                title={event.title}
                featuredIn={event.featuredIn}
                schedule={event.schedule}
                venue={event.venue}
              />
            </div>
            <div data-section="registration" className="order-3">
              <RegistrationCard
                registration={event.registration}
                ticket={ticket}
                startsInLabel={event.schedule.startsInLabel}
              />
            </div>
            <div data-section="about" className="order-4">
              <EventAbout about={event.about} />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
