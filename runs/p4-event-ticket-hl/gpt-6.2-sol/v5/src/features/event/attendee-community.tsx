import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { ContactHostDialog, ReportEventDialog } from '@/features/event/event-message-dialogs';
import { SubscriptionToggle } from '@/features/event/subscription-toggle';
import type { EventDetail } from '@/types/event';

export function AttendeeCommunity({ slug, presentedBy, hostedBy, going }: Pick<EventDetail, 'slug' | 'presentedBy' | 'hostedBy' | 'going'>) {
  return (
    <aside id="community" className="grid gap-6">
      <section aria-label="Presented by">
        <div className="flex items-center gap-3">
          <Image src={presentedBy.logoUrl} width={32} height={32} alt="" className="rounded-lg" />
          <a href={presentedBy.websiteUrl} className="grid min-h-11 content-center md:min-h-0">
            <span className="text-xs text-[var(--text-secondary)]">Presented by</span>
            <span className="flex items-center gap-1 font-semibold">{presentedBy.name} <ChevronRight size={14} aria-hidden className="text-[var(--text-secondary)]" /></span>
          </a>
          <SubscriptionToggle slug={slug} subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="mt-3.5 text-sm leading-[1.5] text-[var(--text-secondary)]">{presentedBy.description}</p>
        <a href={presentedBy.websiteUrl} aria-label="Community website" className="mt-2 inline-grid size-11 place-items-center text-[var(--text-secondary)] md:size-auto">
          <Globe size={16} aria-hidden />
        </a>
      </section>

      <section aria-labelledby="hosts">
        <h2 id="hosts" className="mb-4 border-b border-black/8 pb-2 text-sm font-semibold text-[var(--text-secondary)]">Hosted By</h2>
        <ul className="grid gap-2.5">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex items-center gap-2 font-semibold">
              <Image src={host.avatarUrl} width={24} height={24} alt="" className="rounded-full" />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} aria-label={`${host.name} on X`} className="ml-auto grid size-11 place-items-center text-[var(--text-secondary)] md:size-5">𝕏</a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="going">
        <h2 id="going" className="mb-4 border-b border-black/8 pb-2 text-sm font-semibold text-[var(--text-secondary)]">{going.totalCount} Going</h2>
        <ul aria-label="Featured attendees" className="mb-2 flex pl-0.5">
          {going.featured.map((attendee) => (
            <li key={attendee.id} className="-ml-0.5 not-first:-ml-2.5">
              <Image src={attendee.avatarUrl} width={24} height={24} alt={attendee.name} className="rounded-full ring-2 ring-[var(--surface-canvas)]" />
            </li>
          ))}
        </ul>
        <p className="text-sm text-[var(--text-secondary)]">{going.summaryText}</p>
      </section>

      <div className="flex flex-col items-start gap-2">
        <ContactHostDialog slug={slug} />
        <ReportEventDialog slug={slug} />
      </div>
    </aside>
  );
}
