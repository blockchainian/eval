import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';
import { ContactHostDialog, ReportEventDialog } from '@/features/event/event-message-dialogs';
import { SubscriptionToggle } from '@/features/event/subscription-toggle';

export function EventCommunity({ slug, community, hosts, going }: {
  slug: string;
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}) {
  return (
    <aside aria-label="Event community" className="grid min-w-0 content-start gap-5 md:col-start-1 md:row-start-2">
      <section aria-labelledby="presented-by-title">
        <div className="flex items-center gap-2">
          <a href={community.websiteUrl} target="_blank" rel="noopener noreferrer" className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg">
            <Image src={community.logoUrl} alt="" width={40} height={40} className="shrink-0 rounded-lg border border-(--border-subtle)" />
            <div className="min-w-0">
              <p id="presented-by-title" className="text-xs text-(--text-secondary)">Presented by</p>
              <p className="flex items-center gap-0.5 text-sm font-semibold group-hover:underline">
                {community.name} <ChevronRight size={14} className="shrink-0 text-(--text-secondary)" aria-hidden="true" />
              </p>
            </div>
          </a>
          <SubscriptionToggle slug={slug} isSubscribed={community.isSubscribed} />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-(--text-secondary)">{community.description}</p>
        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${community.name} website`}
          className="mt-2 grid size-11 place-items-center rounded-lg text-(--text-secondary) transition-colors hover:bg-(--surface-control) md:size-8"
        >
          <Globe size={17} aria-hidden="true" />
        </a>
      </section>

      <section aria-labelledby="hosts-title" className="border-t border-(--border-subtle) pt-3">
        <h2 id="hosts-title" className="text-sm font-semibold">Hosted By</h2>
        <ul className="mt-2 grid gap-2">
          {hosts.map((host) => (
            <li key={host.id} className="flex min-h-8 items-center gap-2.5 text-sm">
              <Image src={host.avatarUrl} alt="" width={28} height={28} className="shrink-0 rounded-full" />
              <span className="min-w-0 flex-1 font-medium">{host.name}</span>
              {host.socialLinks.x && (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="grid size-11 place-items-center rounded-lg text-(--text-secondary) transition-colors hover:bg-(--surface-control) md:size-8"
                >
                  <span aria-hidden="true" className="text-base leading-none">𝕏</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="going-title" className="border-t border-(--border-subtle) pt-3">
        <h2 id="going-title" className="text-sm font-semibold tabular-nums">{going.totalCount} Going</h2>
        <ul aria-label="Featured attendees" className="mt-3 flex -space-x-2 pl-0.5">
          {going.featured.map((attendee) => (
            <li key={attendee.id} className="rounded-full ring-2 ring-(--surface-canvas)">
              <Image src={attendee.avatarUrl} alt={attendee.name} width={30} height={30} className="rounded-full" />
            </li>
          ))}
        </ul>
        <p className="mt-2.5 text-sm leading-relaxed text-(--text-secondary) tabular-nums">{going.summaryText}</p>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <ContactHostDialog slug={slug} />
        <ReportEventDialog slug={slug} />
      </div>
    </aside>
  );
}
