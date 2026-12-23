import Image from 'next/image';
import { Community } from '@/features/community/community';
import { AboutEvent } from '@/features/event/about-event';
import { EventOverview } from '@/features/event/event-overview';
import { Navigation } from '@/features/navigation/navigation';
import { RegistrationCard } from '@/features/registration/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const event = await fetchEventDetail();
  return { title: event.title };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  return (
    <>
      <Navigation viewer={viewer} />
      <main className="isolate mx-auto grid w-[calc(100%-2.5rem)] max-w-[590px] gap-y-7 pt-5 pb-16 tabular-nums md:pt-10 lg:max-w-[980px] lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-x-15 lg:pt-14">
        <div className="contents lg:block">
          <div className="relative lg:mb-6">
            <div
              aria-hidden="true"
              className="absolute -inset-4 -z-10 rounded-3xl opacity-25 blur-2xl"
              style={{ background: `radial-gradient(closest-side, ${event.themeColor} 65%, transparent 150%)` }}
            />
            <Image
              src={event.coverImageUrl}
              alt={event.title}
              width={658}
              height={658}
              sizes="(min-width: 1024px) 330px, (min-width: 630px) 590px, calc(100vw - 40px)"
              preload
              className="aspect-square w-full rounded-[20px]"
            />
          </div>

          <div className="order-last min-w-0">
            <Community event={event} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-7">
          <EventOverview event={event} />
          <RegistrationCard event={event} ticket={ticket} />
          <AboutEvent about={event.about} />
        </div>
      </main>
    </>
  );
}
