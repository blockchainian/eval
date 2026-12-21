import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { CommunityActions } from '@/features/event-detail/community-actions';
import { SubscribeToggle } from '@/features/event-detail/subscribe-toggle';
import type {
  CommunityInfo,
  EventGoingSummary,
  HostPerson,
} from '@/types/event';

interface EventSidebarProps {
  presentedBy: CommunityInfo;
  hostedBy: HostPerson[];
  going: EventGoingSummary;
}

export function EventSidebar({
  presentedBy,
  hostedBy,
  going,
}: EventSidebarProps) {
  return (
    <aside className="mt-8 md:col-start-1 md:row-start-2 md:mt-7">
      {/* Presented By */}
      <section aria-label="Community">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative size-8 shrink-0 overflow-hidden rounded-[8px]">
              <Image
                src={presentedBy.logoUrl}
                alt={presentedBy.name}
                width={32}
                height={32}
                className="size-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <p className="text-[12px] font-normal leading-tight text-[#686d75]">
                Presented by
              </p>
              <a
                href={presentedBy.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-[15px] font-semibold leading-snug text-[#131517] transition-colors hover:text-[#40444a]"
              >
                <span className="truncate">{presentedBy.name}</span>
                <ChevronRight
                  className="size-3.5 shrink-0 text-[#767b82]"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          <SubscribeToggle
            communityName={presentedBy.name}
            initialSubscribed={presentedBy.isSubscribed}
          />
        </div>

        <p className="mt-3 text-[13.5px] leading-[1.48] text-[#5c6168]">
          {presentedBy.description}
        </p>

        <div className="mt-2.5">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Visit ${presentedBy.name} website`}
            className="inline-flex min-h-11 min-w-11 items-center justify-start text-[#686d75] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0"
          >
            <Globe className="size-4 stroke-[1.75]" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Hosted By */}
      <section aria-label="Hosted By" className="mt-5">
        <h2 className="border-b border-[var(--border-subtle)] pb-2.5 text-[13px] font-medium text-[#5c6168]">
          Hosted By
        </h2>

        <ul className="mt-3 space-y-2.5">
          {hostedBy.map((host) => (
            <li
              key={host.id}
              className="flex items-center justify-between gap-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative size-6 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
                  <Image
                    src={host.avatarUrl}
                    alt={host.name}
                    width={24}
                    height={24}
                    className="size-full object-cover"
                  />
                </div>
                <span className="truncate text-[15px] font-semibold text-[#131517]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-end text-[#686d75] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0"
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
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

      {/* Going */}
      <section aria-label="Attendees" className="mt-7">
        <h2 className="border-b border-[var(--border-subtle)] pb-2.5 text-[13px] font-medium text-[#5c6168]">
          {going.totalCount} Going
        </h2>

        <div className="mt-3 flex items-center -space-x-2.5">
          {going.featured.map((person) => (
            <div
              key={person.id}
              className="relative size-6 shrink-0 overflow-hidden rounded-full ring-2 ring-[var(--surface-canvas)]"
            >
              <Image
                src={person.avatarUrl}
                alt={person.name}
                width={24}
                height={24}
                className="size-full object-cover"
              />
            </div>
          ))}
        </div>

        <p className="mt-2 text-[12.5px] leading-snug text-[#5c6168]">
          {going.summaryText}
        </p>
      </section>

      {/* Contact / Report */}
      <CommunityActions />
    </aside>
  );
}
