import type { Metadata } from 'next';
import Image from 'next/image';
import { CommunitySidebar } from '@/features/community/community-sidebar';
import { EventAbout, EventHeader } from '@/features/event/event-detail';
import { SiteHeader } from '@/features/navigation/site-header';
import { RegistrationCard } from '@/features/registration/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const event = await fetchEventDetail();
  return { title: event.title, description: event.schedule.displayDate + ' · ' + event.venue.name };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="mx-auto mt-4 grid max-w-[606px] items-start px-5 pb-16 md:max-w-[968px] md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr] md:gap-x-8">
        <Image
          src={event.coverImageUrl}
          alt={event.title}
          width={658}
          height={658}
          sizes="(min-width: 968px) 330px, (min-width: 768px) 34vw, (min-width: 606px) 566px, calc(100vw - 40px)"
          preload
          className="aspect-square w-full rounded-xl"
          style={{ boxShadow: `0 16px 45px -5px color-mix(in srgb, ${event.themeColor} 34%, transparent)` }}
        />

        <article className="mt-5 min-w-0 space-y-6 md:row-span-2 md:mt-0">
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
          <EventAbout about={event.about} />
        </article>

        <CommunitySidebar
          presentedBy={event.presentedBy}
          hostedBy={event.hostedBy}
          going={event.going}
        />
      </main>
    </>
  );
}
