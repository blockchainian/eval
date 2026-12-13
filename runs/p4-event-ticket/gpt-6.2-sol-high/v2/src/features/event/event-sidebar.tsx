import Image from 'next/image';
import { ChevronRight, Globe2 } from 'lucide-react';
import { MessageDialog } from '@/features/event/message-dialog';
import { SubscriptionButton } from '@/features/event/subscription-button';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';

export function EventSidebar({
  community,
  hosts,
  going,
}: {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}) {
  return (
    <aside className="event-sidebar" aria-label="Event community">
      <section aria-label="Presented by">
        <div className="community-row">
          <Image className="community-logo" src={community.logoUrl} alt="" width={42} height={42} />
          <div className="community-name">
            <div className="community-caption">Presented by</div>
            <a href={community.websiteUrl} target="_blank" rel="noopener noreferrer">
              {community.name}<ChevronRight size={15} aria-hidden="true" />
            </a>
          </div>
          <SubscriptionButton subscribed={community.isSubscribed} />
        </div>
        <p className="community-description">{community.description}</p>
        <a
          className="icon-control website-control"
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${community.name} website`}
        >
          <Globe2 size={17} aria-hidden="true" />
        </a>
      </section>

      <section className="sidebar-section" aria-labelledby="hosts-heading">
        <h2 id="hosts-heading">Hosted By</h2>
        <ul className="host-list">
          {hosts.map((host) => (
            <li key={host.id}>
              <Image className="avatar" src={host.avatarUrl} alt="" width={34} height={34} />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a
                  className="icon-control social-control"
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                    <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.6L5.3 22H2.2l7.3-8.4L1.8 2h6.5l4.5 6.9L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="sidebar-section" aria-labelledby="going-heading">
        <h2 id="going-heading" className="tabular-nums">{going.totalCount} Going</h2>
        <ul className="going-avatars" aria-label="Featured attendees">
          {going.featured.map((person) => (
            <li key={person.id}>
              <Image className="avatar" src={person.avatarUrl} alt={person.name} width={34} height={34} />
            </li>
          ))}
        </ul>
        <p className="going-summary">{going.summaryText}</p>
      </section>

      <div className="utility-links">
        <MessageDialog kind="contact" />
        <MessageDialog kind="report" />
      </div>
    </aside>
  );
}
