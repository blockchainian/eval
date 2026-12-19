import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';
import { ContactDialog, ReportDialog, SubscriptionToggle } from './mutation-controls';

export function EventCover({ imageUrl, themeColor }: { imageUrl: string; themeColor: string }) {
  return (
    <div className="event-cover" style={{ '--cover-theme': themeColor } as CSSProperties}>
      <Image
        src={imageUrl}
        alt="Event cover"
        width={658}
        height={658}
        sizes="(min-width: 768px) 330px, calc(100vw - 32px)"
        preload
      />
    </div>
  );
}

export function EventSidebar({
  community, hosts, going,
}: {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}) {
  return (
    <aside className="event-sidebar" aria-label="Event community">
      <section className="community" aria-label="Presented by">
        <div className="community-heading">
          <a className="community-link" href={community.websiteUrl} target="_blank" rel="noopener noreferrer">
            <Image src={community.logoUrl} alt="" width={44} height={44} className="community-logo" />
            <span>
              <span className="muted community-label">Presented by</span>
              <span className="community-name">{community.name} <ChevronRight size={15} aria-hidden /></span>
            </span>
          </a>
          <SubscriptionToggle subscribed={community.isSubscribed} />
        </div>
        <p className="muted">{community.description}</p>
        <a className="social-link" href={community.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={`${community.name} website`}>
          <Globe size={17} aria-hidden />
        </a>
      </section>
      <section className="rail-section">
        <h2>Hosted By</h2>
        <ul className="host-list">
          {hosts.map((host) => (
            <li key={host.id}>
              <Image src={host.avatarUrl} alt="" width={32} height={32} className="event-avatar" />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a className="social-link" href={host.socialLinks.x} target="_blank" rel="noopener noreferrer" aria-label={`${host.name} on X`}>
                  𝕏
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="rail-section">
        <h2 className="tabular-nums">{going.totalCount} Going</h2>
        <ul className="attendee-list" aria-label="Featured attendees">
          {going.featured.map((attendee) => (
            <li key={attendee.id}>
              <Image src={attendee.avatarUrl} alt={attendee.name} width={34} height={34} className="event-avatar" />
            </li>
          ))}
        </ul>
        <p className="muted">{going.summaryText}</p>
      </section>
      <div className="event-utilities">
        <ContactDialog />
        <ReportDialog />
      </div>
    </aside>
  );
}
