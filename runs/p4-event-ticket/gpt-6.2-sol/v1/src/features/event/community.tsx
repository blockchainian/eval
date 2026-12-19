import { ChevronRight, Globe2 } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import type { EventDetail } from '@/types/event';
import { CommunitySubscription } from './community-subscription';
import { CommunityMessageDialog } from './community-message-dialog';

type CommunityProps = Pick<EventDetail, 'slug' | 'presentedBy' | 'hostedBy' | 'going'>;

export function Community({ slug, presentedBy, hostedBy, going }: CommunityProps) {
  return (
    <aside aria-label="Event community" className="grid gap-5 text-sm">
      <section aria-labelledby="presented-by" className="grid gap-2">
        <h2 id="presented-by" className="text-sm font-semibold">Presented by</h2>
        <div className="flex items-center gap-2">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg font-semibold transition-colors hover:bg-black/5 active:bg-black/10"
          >
            <Image src={presentedBy.logoUrl} width={36} height={36} alt="" className="shrink-0 rounded-lg" />
            <span className="min-w-0 break-words">{presentedBy.name}</span>
            <ChevronRight aria-hidden="true" size={15} className="shrink-0 text-[var(--text-secondary)]" />
          </a>
          <CommunitySubscription slug={slug} subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="leading-relaxed text-[var(--text-secondary)]">{presentedBy.description}</p>
        <a
          href={presentedBy.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${presentedBy.name} website`}
          className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'size-11 justify-self-start' })}
        >
          <Globe2 aria-hidden="true" size={18} />
        </a>
      </section>

      <section aria-labelledby="hosted-by" className="grid gap-2 border-t border-[var(--border-subtle)] pt-4">
        <h2 id="hosted-by" className="text-sm font-semibold">Hosted By</h2>
        <ul className="grid gap-2">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex min-h-11 min-w-0 items-center gap-2.5">
              <Image src={host.avatarUrl} width={32} height={32} alt="" className="shrink-0 rounded-full" />
              <span className="min-w-0 flex-1 break-words font-medium">{host.name}</span>
              {host.socialLinks.x && (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'size-11' })}
                >
                  <span aria-hidden="true" className="text-base">𝕏</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="event-going" className="grid gap-2.5 border-t border-[var(--border-subtle)] pt-4">
        <h2 id="event-going" className="text-sm font-semibold tabular-nums" aria-live="polite">{going.totalCount} Going</h2>
        <ul className="flex -space-x-2" aria-label="Featured attendees">
          {going.featured.map((attendee) => (
            <li key={attendee.id} className="rounded-full border-2 border-[var(--surface-canvas)]">
              <Image src={attendee.avatarUrl} width={30} height={30} alt={attendee.name} className="rounded-full" />
            </li>
          ))}
        </ul>
        <p className="text-[var(--text-secondary)] tabular-nums">{going.summaryText}</p>
      </section>

      <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
        <CommunityMessageDialog slug={slug} type="contact" />
        <CommunityMessageDialog slug={slug} type="report" />
      </div>
    </aside>
  );
}
