import '@/features/event/event.css';
import '@/features/event/registration.css';
import '@/features/event/responsive.css';
import Image from 'next/image';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { Community } from '@/features/event/community';
import { Overview, About } from '@/features/event/details';
import { Registration } from '@/features/event/registration';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { title, venue } = await fetchEventDetail();
  return { title, description: [title, venue.name, venue.city].join(' · ') };
}

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);

  return (
    <>
      <Navigation viewer={viewer} event={event} />
      <main className='event-layout'>
        <div className='rail'>
          <div className='cover'>
            <div className='glow' style={{ background: `radial-gradient(closest-side, ${event.themeColor}, transparent)` }} />
            <Image src={event.coverImageUrl} alt={event.title} width={658} height={658}
              sizes='(max-width: 767px) 100vw, 336px' preload />
          </div>
          <Community event={event} />
        </div>
        <div className='details'>
          <Overview event={event} />
          <Registration event={event} ticket={ticket} />
          <About about={event.about} />
        </div>
      </main>
    </>
  );
}
