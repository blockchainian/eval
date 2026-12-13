import { ChevronRight, Globe2 } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { MessageDialog } from './message-dialog';
import { SubscriptionToggle } from './subscription-toggle';

export function EventSidebar({ presentedBy, hostedBy, going }: Pick<EventDetail, 'presentedBy' | 'hostedBy' | 'going'>) {
  return (
    <aside className="event-sidebar" aria-label="Event community">
      <section aria-label="Presented by" className="community">
        <div className="community-heading">
          <a className="community-link" href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer">
            <Image className="community-logo" src={presentedBy.logoUrl} alt="" width={44} height={44} />
            <span className="min-w-0">
              <span className="community-label">Presented by</span>
              <strong>{presentedBy.name}</strong>
            </span>
            <ChevronRight size={15} aria-hidden="true" />
          </a>
          <SubscriptionToggle subscribed={presentedBy.isSubscribed} />
        </div>
        <p>{presentedBy.description}</p>
        <a className="icon-control website-link" aria-label={`${presentedBy.name} website`} href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer">
          <Globe2 size={17} aria-hidden="true" />
        </a>
      </section>
      <section className="sidebar-section" aria-labelledby="hosts-heading">
        <h2 id="hosts-heading">Hosted By</h2>
        <ul className="hosts">
          {hostedBy.map((host) => (
            <li key={host.id}>
              <Image src={host.avatarUrl} alt="" width={29} height={29} className="avatar" />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a className="icon-control social-link" href={host.socialLinks.x} target="_blank" rel="noopener noreferrer" aria-label={`${host.name} on X`}>
                  <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.4L5.5 22H2.4l7.3-8.4L1.8 2h6.5l4.5 6.8L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="sidebar-section" aria-labelledby="going-heading">
        <h2 id="going-heading" className="tabular-nums">{going.totalCount} Going</h2>
        <div className="attendee-stack">
          {going.featured.slice(0, 6).map((person) => (
            <Image key={person.id} src={person.avatarUrl} alt={person.name} width={35} height={35} className="avatar" />
          ))}
        </div>
        <p className="going-summary">{going.summaryText}</p>
      </section>
      <div className="sidebar-section utility-links">
        <MessageDialog kind="contact" />
        <MessageDialog kind="report" />
      </div>
    </aside>
  );
}
