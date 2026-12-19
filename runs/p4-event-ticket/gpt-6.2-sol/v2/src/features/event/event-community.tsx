import Image from 'next/image';
import { ChevronRight, Globe2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventDetail } from '@/types/event';
import { cn } from '@/utils/cn';
import { ContactHost, ReportEvent } from './mutation-dialog';
import { Subscription } from './subscription';

export function EventCommunity({ slug, presentedBy, hostedBy, going }: Pick<EventDetail, 'slug' | 'presentedBy' | 'hostedBy' | 'going'>) {
  const socialClass = cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'social-link');

  return (
    <aside className="event-community" aria-label="Event community">
      <section aria-labelledby="community-title">
        <div className="community-heading">
          <Image src={presentedBy.logoUrl} alt="" width={42} height={42} className="community-logo" />
          <div className="community-name">
            <p>Presented by</p>
            <h2 id="community-title">
              <a href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer">
                {presentedBy.name} <ChevronRight size={15} aria-hidden="true" />
              </a>
            </h2>
          </div>
          <Subscription slug={slug} subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="community-description">{presentedBy.description}</p>
        <a className={socialClass} href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer"
          aria-label={`${presentedBy.name} website`}><Globe2 size={17} aria-hidden="true" /></a>
      </section>
      <section className="rail-section" aria-labelledby="hosts-title">
        <h2 id="hosts-title">Hosted By</h2>
        <ul className="host-list">
          {hostedBy.map((host) => (
            <li key={host.id}>
              <Image src={host.avatarUrl} alt="" width={28} height={28} className="avatar" />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a className={socialClass} href={host.socialLinks.x} target="_blank" rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}><span aria-hidden="true">𝕏</span></a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="rail-section" aria-labelledby="going-title">
        <h2 id="going-title" className="tabular-nums">{going.totalCount} Going</h2>
        <ul className="attendee-stack" aria-label="Featured attendees">
          {going.featured.map((person) => (
            <li key={person.id}><Image src={person.avatarUrl} alt={person.name} width={32} height={32} className="avatar" /></li>
          ))}
        </ul>
        <p className="community-description">{going.summaryText}</p>
      </section>
      <div className="event-utilities rail-section">
        <ContactHost slug={slug} />
        <ReportEvent slug={slug} />
      </div>
    </aside>
  );
}
