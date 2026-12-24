import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { ContactHostDialog, ReportEventDialog } from '@/features/event/message-dialogs';
import { SubscriptionToggle } from '@/features/event/subscription-toggle';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';

export function EventSidebar({
  slug,
  community,
  hosts,
  going,
}: {
  slug: string;
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}) {
  return (
    <aside className="grid min-w-0 content-start gap-6 md:col-start-1 md:row-start-2">
      <section id="featured-singapore" aria-label="Community">
        <div className="flex items-center justify-between gap-2">
          <a href={community.websiteUrl} className="flex min-h-11 min-w-0 items-center gap-3 rounded-md md:min-h-9">
            <Image src={community.logoUrl} alt="" width={32} height={32} className="shrink-0 rounded-lg" />
            <span>
              <span className="block text-xs text-[var(--text-secondary)]">Presented by</span>{' '}
              <strong className="flex items-center gap-1 leading-5 font-semibold">
                {community.name} <ChevronRight size={14} aria-hidden="true" className="text-[var(--text-secondary)]" />
              </strong>
            </span>
          </a>
          <SubscriptionToggle slug={slug} subscribed={community.isSubscribed} />
        </div>
        <p className="mt-3 text-sm leading-[21px] tracking-[-0.015em] text-[var(--text-secondary)]">{community.description}</p>
        <a
          href={community.websiteUrl}
          aria-label={`${community.name} website`}
          className="mt-2 inline-grid size-11 place-items-center rounded-md text-[var(--text-secondary)] md:size-5 md:justify-items-start"
        >
          <Globe size={16} aria-hidden="true" />
        </a>
      </section>

      <section aria-labelledby="hosts-heading">
        <h2 id="hosts-heading" className="border-b border-[var(--border-subtle)] pb-2 text-sm font-medium text-[var(--text-secondary)]">
          Hosted By
        </h2>
        <ul className="mt-3 grid gap-2">
          {hosts.map((host) => (
            <li key={host.id} className="flex min-h-[30px] items-center gap-2">
              <Image src={host.avatarUrl} alt="" width={24} height={24} className="shrink-0 rounded-full" />
              <span className="min-w-0 flex-1 font-medium">{host.name}</span>
              {host.socialLinks.x && (
                <a
                  href={host.socialLinks.x}
                  aria-label={`${host.name} on X`}
                  className="grid size-11 shrink-0 place-items-center rounded-md text-[var(--text-secondary)] md:size-6 md:justify-items-end"
                >
                  <span aria-hidden="true">𝕏</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="going-heading">
        <h2 id="going-heading" className="border-b border-[var(--border-subtle)] pb-2 text-sm font-medium text-[var(--text-secondary)]">
          {going.totalCount} Going
        </h2>
        <div aria-hidden="true" className="mt-3.5 flex flex-wrap -space-x-3">
          {going.featured.map((attendee) => (
            <Image key={attendee.id} src={attendee.avatarUrl} alt="" width={26} height={26} className="rounded-full border border-[var(--surface-canvas)]" />
          ))}
        </div>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{going.summaryText}</p>
      </section>

      <div className="flex flex-col items-start gap-2 md:-mt-1 md:gap-1">
        <ContactHostDialog slug={slug} />
        <ReportEventDialog slug={slug} />
      </div>
    </aside>
  );
}
