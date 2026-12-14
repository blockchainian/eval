import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { Community } from '@/features/event/community';
import { EventHeader, About } from '@/features/event/details';
import { Registration } from '@/features/event/registration';
import '@/features/event/event.css';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);

  return (
    <>
      <Navigation viewer={viewer} />
      <main className="event">
        <div className="left-column">
          <Image className="cover" src={event.coverImageUrl} alt={event.title}
            width={330} height={330} preload unoptimized
            style={{ boxShadow: `0 12px 52px -10px ${event.themeColor}59` }} />
          <Community community={event.presentedBy} hosts={event.hostedBy} going={event.going} />
        </div>
        <div className="details">
          <EventHeader event={event} />
          <Registration registration={event.registration} startsIn={event.schedule.startsInLabel} ticket={ticket} />
          <About about={event.about} />
        </div>
      </main>
    </>
  );
}
