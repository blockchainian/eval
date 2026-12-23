import Image from 'next/image';
import type { CSSProperties } from 'react';
import { EventCommunity } from '@/features/event/event-community';
import { EventNavigation } from '@/features/event/event-navigation';
import { EventAbout, EventOverview } from '@/features/event/event-overview';
import { RegistrationCard } from '@/features/event/registration-card';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);

  return (
    <>
      <EventNavigation viewer={viewer} />

      <main className="mx-auto grid max-w-[1000px] gap-6 px-4 py-6 sm:px-6 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.55fr)] md:gap-8 md:py-10 lg:grid-cols-[330px_minmax(0,1fr)] lg:gap-10">
        <div className="relative isolate mx-auto w-full max-w-[400px] md:col-start-1 md:row-start-1 md:self-start">
          <div aria-hidden="true" className="pointer-events-none absolute -inset-3 -z-10 rounded-3xl opacity-[0.22] blur-lg"
            style={{ background: 'radial-gradient(ellipse, var(--event-glow) 34%, transparent 72%)', '--event-glow': event.themeColor } as CSSProperties} />
          <Image
            src={event.coverImageUrl}
            alt={`${event.title} cover`}
            width={660}
            height={660}
            sizes="(min-width: 1024px) 330px, (min-width: 768px) 36vw, (min-width: 440px) 400px, calc(100vw - 32px)"
            preload
            className="aspect-square w-full rounded-xl border border-[var(--border-subtle)] object-cover"
          />
        </div>

        <div className="grid min-w-0 gap-5 md:col-start-2 md:row-span-2 md:row-start-1 md:content-start">
          <EventOverview featuredIn={event.featuredIn} title={event.title} schedule={event.schedule} venue={event.venue} />
          <RegistrationCard registration={event.registration} ticket={ticket} startsIn={event.schedule.startsInLabel} />
          <EventAbout about={event.about} />
        </div>

        <EventCommunity presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
      </main>
    </>
  );
}
