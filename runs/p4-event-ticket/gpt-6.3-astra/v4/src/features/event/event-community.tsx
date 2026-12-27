import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { ContactHostDialog, ReportDialog } from './event-dialogs';
import { SubscriptionButton } from './subscription-button';

export function EventCommunity({ event }: { event: EventDetail }) {
  const { presentedBy: community, hostedBy, going } = event;
  const headingStyle = 'mb-4 border-b border-black/6 pb-2 font-medium';

  return (
    <aside id="community" className="grid min-w-0 gap-6 text-sm/5.25 tracking-[-0.012em] text-[#5c6168]">
      <section>
        <div className="flex items-center gap-3">
          <a href={community.websiteUrl} className="flex min-h-11 items-center gap-3 md:min-h-8">
            <Image src={community.logoUrl} width={32} height={32} alt="" className="rounded-lg" />
            <div>
              <p className="text-xs/4 font-medium">Presented by</p>
              <h2 className="flex items-center gap-0.5 text-base/6 font-semibold tracking-[-0.02em] text-[#131517]">
                {community.name}<ChevronRight size={15} className="text-[#878c94]" />
              </h2>
            </div>
          </a>
          <SubscriptionButton isSubscribed={community.isSubscribed} />
        </div>
        <p className="mt-[11px] tracking-[-0.018em]">{community.description}</p>
        <a href={community.websiteUrl} aria-label="Community website" className="mt-2 flex size-11 items-center md:size-5">
          <Globe size={16} />
        </a>
      </section>

      <section>
        <h2 className={headingStyle}>Hosted By</h2>
        <ul className="grid gap-3.5">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex items-center gap-2 font-medium">
              <Image src={host.avatarUrl} width={24} height={24} alt="" className="rounded-full" />
              <span className="text-base tracking-[-0.02em] text-[#131517]">{host.name}</span>
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} aria-label={`${host.name} on X`} className="ml-auto grid size-11 place-items-center md:size-4">
                  <svg viewBox="0 0 16 16" width="16" fill="currentColor" aria-hidden="true">
                    <path d="M1 1h4.3L9 6l4.3-5h1.5L9.7 7l5.4 8h-4.2L6.8 9.2 1.9 15H.4l5.7-6.8Zm2.1 1.1 8.4 11.8H13L4.7 2.1Z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={`${headingStyle} mt-0.5`}>{going.totalCount} Going</h2>
        <div className="flex -space-x-[10px]">
          {going.featured.map((person) => (
            <Image key={person.id} alt={person.name} src={person.avatarUrl} width={24} height={24} className="rounded-full ring-2 ring-[#f3f5f7]" />
          ))}
        </div>
        <p className="mt-2">{going.summaryText}</p>
      </section>

      <div className="grid justify-items-start gap-2">
        <ContactHostDialog />
        <ReportDialog />
      </div>
    </aside>
  );
}
