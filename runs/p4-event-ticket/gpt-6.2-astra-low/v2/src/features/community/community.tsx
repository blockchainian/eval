import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { CommunityDialog } from './community-dialog';
import { SubscribeButton } from './subscribe-button';
import styles from './community.module.css';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy, hostedBy, going } = event;

  return (
    <aside className={styles.community} aria-label="Event community">
      <section>
        <div className={styles.presenter}>
          <Image src={presentedBy.logoUrl} alt="" width={46} height={46} className={styles.logo} />
          <div>
            <div className={styles.eyebrow}>Presented by</div>
            <a href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer" className={styles.name}>
              {presentedBy.name}<ChevronRight size={14} aria-hidden="true" />
            </a>
          </div>
          <SubscribeButton subscribed={presentedBy.isSubscribed} />
        </div>
        <p className={styles.description}>{presentedBy.description}</p>
        <a className={styles.website} href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={`Visit ${presentedBy.name} website`}>
          <Globe size={16} aria-hidden="true" />{new URL(presentedBy.websiteUrl).hostname}
        </a>
      </section>
      <section className={styles.section}>
        <h2 className={styles.heading}>Hosted By</h2>
        <ul className={styles.hosts}>
          {hostedBy.map((host) => (
            <li key={host.id}>
              <Image src={host.avatarUrl} width={27} height={27} alt="" className={styles.avatar} />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} target="_blank" rel="noopener noreferrer" className={styles.social} aria-label={`${host.name} on X`}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M18.9 2h3.3l-7.2 8.3L23.5 22h-6.7l-5.2-6.8L5.6 22H2.3l7.8-8.9L1.9 2h6.9l4.7 6.3L18.9 2Zm-1.2 18h1.9L7.8 3.9H5.7L17.7 20Z" /></svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.section}>
        <h2 className={styles.heading}>{going.totalCount} Going</h2>
        <div className={styles.attendees}>
          {going.featured.map((person) => (
            <Image key={person.id} src={person.avatarUrl} alt={person.name} width={32} height={32} className={styles.avatar} />
          ))}
        </div>
        <p className={styles.summary}>{going.summaryText}</p>
      </section>
      <div className={styles.utilities}>
        <CommunityDialog mode="contact" />
        <CommunityDialog mode="report" />
      </div>
    </aside>
  );
}
