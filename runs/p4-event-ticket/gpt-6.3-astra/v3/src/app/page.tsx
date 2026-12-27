import Image from 'next/image';
import { EventNavigation } from '@/features/event/event-navigation';
import { EventOverview, EventCommunity } from '@/features/event/event-detail';
import { TicketDialog } from '@/features/ticket/ticket-dialog';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(),
    fetchEventDetail(),
    fetchEventTicket(),
  ]);

  const { name, avatarUrl, clockDisplay, unreadNotifications } = viewer;

  return (
    <>
      <title>{event.title}</title>
      <EventNavigation viewer={{ name, avatarUrl, clockDisplay, unreadNotifications }} />

      <main className="mx-auto grid max-w-[968px] gap-x-8 gap-y-6 px-5 pt-4 pb-12 md:grid-cols-[minmax(0,330fr)_minmax(0,566fr)] md:grid-rows-[auto_1fr]">
        <Image
          src={event.coverImageUrl}
          alt={event.title}
          width={658}
          height={658}
          preload
          unoptimized
          style={{ boxShadow: `0 16px 48px ${event.themeColor}50` }}
          className="aspect-square w-full rounded-xl"
        />

        <div className="min-w-0 md:col-start-2 md:row-span-2">
          <EventOverview event={event}>
            <TicketDialog ticket={ticket} />
          </EventOverview>
        </div>

        <EventCommunity event={event} />
      </main>
    </>
  );
}
