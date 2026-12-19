import Image from 'next/image';
import { Community } from '@/features/event/community';
import { About, Overview } from '@/features/event/details';
import { Registration } from '@/features/event/registration';
import { Header } from '@/features/navigation/header';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const event = await fetchEventDetail();
  return { title: event.title };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);

  return (
    <>
      <Header viewer={viewer} />
      <main className="mx-auto grid max-w-[1024px] grid-cols-1 gap-y-7 px-5 pt-4 pb-20 md:grid-cols-[34%_1fr] md:grid-rows-[auto_1fr] md:gap-x-10 md:px-8 md:pt-10 lg:grid-cols-[330px_1fr] lg:gap-x-14">
        <div className="relative isolate mx-auto w-full max-w-[410px]">
          <div
            aria-hidden
            className="absolute -inset-[5%] -z-10 opacity-25 blur-2xl"
            style={{ background: `radial-gradient(closest-side, ${event.themeColor} 55%, transparent)` }}
          />
          <Image
            src={event.coverImageUrl}
            alt={event.title}
            width={658}
            height={658}
            sizes="(min-width: 1024px) 330px, (min-width: 768px) 32vw, (min-width: 450px) 410px, 92vw"
            preload
            className="aspect-square w-full rounded-[20px] ring-1 ring-black/5"
          />
        </div>
        <div className="min-w-0 space-y-8 md:col-start-2 md:row-span-2 md:row-start-1">
          <Overview event={event} />
          <Registration registration={event.registration} countdown={event.schedule.startsInLabel} ticket={ticket} />
          <About about={event.about} />
        </div>
        <Community event={event} />
      </main>
    </>
  );
}
