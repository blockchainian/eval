import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { SubscribeToggle } from '@/features/event-detail/subscribe-toggle';
import { UtilityDialogs } from '@/features/event-detail/utility-dialogs';
import type { EventDetail } from '@/types/event';

interface EventSidebarSectionsProps {
  eventTitle: string;
  presentedBy: EventDetail['presentedBy'];
  hostedBy: EventDetail['hostedBy'];
  going: EventDetail['going'];
}

export function EventSidebarSections({
  eventTitle,
  presentedBy,
  hostedBy,
  going,
}: EventSidebarSectionsProps) {
  return (
    <aside className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
          >
            <div className="relative size-9 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
              <Image
                src={presentedBy.logoUrl}
                alt={presentedBy.name}
                width={36}
                height={36}
                sizes="36px"
                className="size-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <p className="text-xs text-[var(--text-secondary)]">Presented by</p>
              <p className="flex items-center gap-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">
                <span className="truncate">{presentedBy.name}</span>
                <ChevronRight
                  className="size-3.5 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </p>
            </div>
          </a>

          <SubscribeToggle
            communityName={presentedBy.name}
            initialSubscribed={presentedBy.isSubscribed}
          />
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {presentedBy.description}
        </p>

        <div>
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Visit ${presentedBy.name} website`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-8 md:min-w-8"
          >
            <Globe className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section className="border-t border-[var(--border-subtle)] pt-5">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
          Hosted By
        </h2>

        <ul className="mt-3.5 flex flex-col gap-3">
          {hostedBy.map((host) => (
            <li
              key={host.id}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative size-7 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
                  <Image
                    src={host.avatarUrl}
                    alt={host.name}
                    width={28}
                    height={28}
                    sizes="28px"
                    className="size-full object-cover"
                  />
                </div>
                <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-8 md:min-w-8"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-[var(--border-subtle)] pt-5">
        <h2 className="text-sm font-semibold tabular-nums text-[var(--text-secondary)]">
          {going.totalCount} Going
        </h2>

        <div className="mt-3 flex items-center -space-x-2">
          {going.featured.map((person) => (
            <div
              key={person.id}
              className="relative size-7 overflow-hidden rounded-full ring-2 ring-[var(--surface-canvas)]"
            >
              <Image
                src={person.avatarUrl}
                alt={person.name}
                width={28}
                height={28}
                sizes="28px"
                className="size-full object-cover"
              />
            </div>
          ))}
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          {going.summaryText}
        </p>
      </section>

      <div className="border-t border-[var(--border-subtle)] pt-4">
        <UtilityDialogs eventTitle={eventTitle} />
      </div>
    </aside>
  );
}
