import Image from 'next/image';
import type { CSSProperties } from 'react';
import { Community } from '@/features/event/community';
import { EventAbout, EventOverview } from '@/features/event/event-details';
import { EventHeader } from '@/features/event/header';
import { Registration } from '@/features/event/registration';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import styles from './page.module.css';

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
      <a href="#event-details" className={styles.skip}>Skip to event details</a>
      <EventHeader viewer={viewer} eventTitle={event.title} featuredHref={event.featuredIn.href} />
      <main className={styles.layout}>
        <div className={styles.cover} style={{ '--cover-color': event.themeColor } as CSSProperties}>
          <Image src={event.coverImageUrl} alt={`${event.title} event cover`} fill preload
            sizes="(min-width: 1024px) 330px, (min-width: 568px) 520px, calc(100vw - 40px)" />
        </div>
        <div className={styles.details}>
          <EventOverview title={event.title} featuredIn={event.featuredIn} schedule={event.schedule} venue={event.venue} />
          <Registration slug={event.slug} registration={event.registration} ticket={ticket} startsInLabel={event.schedule.startsInLabel} />
          <EventAbout about={event.about} />
        </div>
        <div className={styles.community}
          id={event.featuredIn.href.startsWith('#') ? event.featuredIn.href.slice(1) : undefined}>
          <Community slug={event.slug} presentedBy={event.presentedBy} hostedBy={event.hostedBy} going={event.going} />
        </div>
      </main>
    </>
  );
}
