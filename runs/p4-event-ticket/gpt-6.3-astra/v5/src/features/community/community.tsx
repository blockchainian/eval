import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { Subscription } from './subscription';

type CommunityProps = Pick<EventDetail, 'presentedBy' | 'hostedBy' | 'going'>;
const sectionHeading = 'mb-3 border-t border-(--border-subtle) pt-3 font-medium text-(--text-secondary)';
const externalLink = 'grid size-11 place-items-center rounded-full text-(--text-secondary) transition-colors hover:bg-black/5 active:bg-black/10 md:size-8';

export function Community({ presentedBy, hostedBy, going }: CommunityProps) {
  return (
    <div className="space-y-6 text-sm">
      <section>
        <div className="flex flex-wrap items-center gap-2">
          <Image src={presentedBy.logoUrl} alt="" width={40} height={40} className="rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-(--text-secondary)">Presented by</p>
            <h2 className="font-semibold">
              {presentedBy.name} <ChevronRight className="inline" size={14} />
            </h2>
          </div>
          <Subscription subscribed={presentedBy.isSubscribed} />
        </div>

        <p className="mt-3 text-(--text-secondary)">{presentedBy.description}</p>
        <a href={presentedBy.websiteUrl} aria-label={`${presentedBy.name} website`} target="_blank" rel="noopener noreferrer" className={`${externalLink} mt-1 -ml-2`}>
          <Globe size={17} />
        </a>
      </section>

      <section>
        <h2 className={sectionHeading}>Hosted By</h2>
        <ul className="space-y-2">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex items-center gap-2 font-medium">
              <Image src={host.avatarUrl} alt="" width={28} height={28} className="rounded-full" />
              {host.name}
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} aria-label={`${host.name} on X`} target="_blank" rel="noopener noreferrer" className={`${externalLink} ml-auto`}>
                  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.9 2H22l-7.7 8.8L23.4 22h-7.1l-5.6-7.3L4.3 22H1.2l8-9.2L.6 2h7.3l5.1 6.7L18.9 2Zm-1.5 18h2L6.8 3.9H4.6Z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="tabular-nums">
        <h2 className={sectionHeading}>{going.totalCount} Going</h2>
        <div className="flex -space-x-2">
          {going.featured.map((attendee) => (
            <Image key={attendee.id} src={attendee.avatarUrl} alt={attendee.name} width={32} height={32} className="rounded-full ring-2 ring-(--surface-canvas)" />
          ))}
        </div>
        <p className="mt-2 text-(--text-secondary)">{going.summaryText}</p>
      </section>
    </div>
  );
}
