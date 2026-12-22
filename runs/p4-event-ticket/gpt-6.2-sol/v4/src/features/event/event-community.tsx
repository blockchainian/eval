import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { ContactHostDialog, ReportEventDialog } from './action-dialogs';
import { SubscriptionToggle } from './registration-controls';

export function EventCommunity({ presentedBy, hostedBy, going }: Pick<EventDetail, 'presentedBy' | 'hostedBy' | 'going'>) {
  return (
    <aside id="featured-singapore" aria-label="Event community" className="space-y-4 text-sm">
      <section aria-label="Presented by">
        <div className="flex items-center gap-2.5">
          <Image src={presentedBy.logoUrl} width={40} height={40} alt="" className="rounded-lg" />
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Presented by</p>
            <h2 className="mt-0.5 flex items-center gap-1 font-semibold">{presentedBy.name} <ChevronRight size={14} aria-hidden="true" /></h2>
          </div>
          <SubscriptionToggle subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="mt-3 leading-relaxed text-[var(--text-secondary)]">{presentedBy.description}</p>
        <a href={presentedBy.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={`Visit ${presentedBy.name} website`}
          className="mt-1 grid size-8 place-items-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/5 max-md:size-11">
          <Globe size={17} />
        </a>
      </section>

      <section aria-labelledby="event-hosts" className="border-t border-[var(--border-subtle)] pt-4">
        <h2 id="event-hosts" className="mb-2 font-semibold">Hosted By</h2>
        <ul className="space-y-2">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex min-h-8 items-center gap-2">
              <Image src={host.avatarUrl} alt="" width={28} height={28} className="rounded-full" />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} target="_blank" rel="noopener noreferrer" aria-label={`${host.name} on X`}
                  className="ml-auto grid size-8 place-items-center rounded-full text-[var(--text-secondary)] hover:bg-black/5 max-md:size-11">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                    <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.8 5.7 22H2.5l7.3-8.5L2 2h6.5l4.5 6.7L18.9 2Zm-1.1 18h1.7L7.5 3.9H5.6L17.8 20Z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="event-going" className="border-t border-[var(--border-subtle)] pt-4 tabular-nums">
        <h2 id="event-going" className="mb-2 font-semibold">{going.totalCount} Going</h2>
        <ul className="flex -space-x-1.5" aria-label="Featured attendees">
          {going.featured.map((attendee) => (
            <li key={attendee.id}>
              <Image src={attendee.avatarUrl} alt={attendee.name} width={28} height={28} className="rounded-full ring-2 ring-[var(--surface-canvas)]" />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[var(--text-secondary)]">{going.summaryText}</p>
      </section>

      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <ContactHostDialog />
        <ReportEventDialog />
      </div>
    </aside>
  );
}
