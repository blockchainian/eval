import Image from 'next/image';
import { Community } from '@/features/community/community';
import { AboutEvent, EventOverview } from '@/features/event/event-details';
import { ContactHost, InviteFriend, ReportEvent } from '@/features/messages/dialogs';
import { Header } from '@/features/navigation/header';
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
      <title>{event.title}</title>
      <Header viewer={viewer} />

      <main className="mx-auto grid w-[calc(100%-2.5rem)] max-w-[976px] items-start gap-6 pt-4 pb-16 md:w-[calc(100%-4rem)] md:grid-cols-[33.8%_1fr] md:gap-x-[6%] md:pt-10">
        <aside className="max-md:contents">
          <div className="relative isolate">
            <div
              aria-hidden
              className="absolute -inset-4 -z-10 opacity-25 blur-2xl"
              style={{ background: `radial-gradient(ellipse, ${event.themeColor} 50%, transparent 85%)` }}
            />
            <Image
              src={event.coverImageUrl}
              alt={event.title}
              width={658}
              height={658}
              sizes="(min-width: 1040px) 330px, (min-width: 768px) 34vw, 100vw"
              className="aspect-square w-full rounded-3xl"
              preload
            />
          </div>

          <div className="order-last md:mt-6">
            <Community presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
            <div className="mt-5 flex flex-col items-start gap-2 md:gap-0">
              <ContactHost />
              <ReportEvent />
            </div>
          </div>
        </aside>

        <article className="min-w-0 space-y-7">
          <EventOverview featuredIn={event.featuredIn} title={event.title} schedule={event.schedule} venue={event.venue} />

          <RegistrationCard
            registration={event.registration}
            ticket={ticket}
            startsInLabel={event.schedule.startsInLabel}
            invite={<InviteFriend />}
          />

          <AboutEvent about={event.about} />
        </article>
      </main>
    </>
  );
}
