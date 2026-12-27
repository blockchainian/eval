import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { EventSupportDialogs } from '@/features/event-detail/components/event-support-dialogs';
import { SubscribeToggleButton } from '@/features/event-detail/components/subscribe-toggle-button';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';

export interface EventSidebarInfoProps {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
  eventTitle: string;
}

export function EventSidebarInfo({
  community,
  hosts,
  going,
  eventTitle,
}: EventSidebarInfoProps) {
  return (
    <div className="mt-5">
      {/* Presented by */}
      <section aria-label="Presented by">
        <div className="flex items-center gap-3">
          <Image
            src={community.logoUrl}
            alt={`${community.name} logo`}
            width={36}
            height={36}
            className="size-9 shrink-0 rounded-lg object-cover"
          />

          <div className="min-w-0 flex-1">
            <p className="text-[12px] leading-tight text-[#5c6168]">Presented by</p>
            <a
              href={community.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex max-w-full items-center gap-0.5 rounded text-[14.5px] font-semibold leading-tight text-[#131517] transition-colors outline-none hover:text-black focus-visible:ring-2 focus-visible:ring-neutral-900/20"
            >
              <span className="truncate">{community.name}</span>
              <ChevronRight className="size-3.5 shrink-0 text-[#5c6168]" aria-hidden="true" />
            </a>
          </div>

          <SubscribeToggleButton
            communityName={community.name}
            initialIsSubscribed={community.isSubscribed}
          />
        </div>

        <p className="mt-3 text-[13px] leading-[1.5] text-[#5c6168]">
          {community.description}
        </p>

        <a
          href={community.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit community website"
          className="mt-2.5 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[#5c6168] transition-colors outline-none hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-7 md:min-w-7 md:justify-start"
        >
          <Globe className="size-4" aria-hidden="true" />
        </a>
      </section>

      {/* Hosted By */}
      <section aria-labelledby="hosted-by-heading" className="mt-6">
        <h2
          id="hosted-by-heading"
          className="border-b border-black/[0.08] pb-2.5 text-[13.5px] font-semibold text-[#5c6168]"
        >
          Hosted By
        </h2>

        <ul className="mt-3 space-y-2.5">
          {hosts.map((host) => (
            <li key={host.id} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Image
                  src={host.avatarUrl}
                  alt={host.name}
                  width={24}
                  height={24}
                  className="size-6 shrink-0 rounded-full object-cover"
                />
                <span className="truncate text-[14px] font-semibold text-[#131517]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-[#5c6168] transition-colors outline-none hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-7 md:min-w-7"
                >
                  <XSocialMark />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {/* Going */}
      <section aria-labelledby="going-count-heading" className="mt-6">
        <h2
          id="going-count-heading"
          className="border-b border-black/[0.08] pb-2.5 text-[13.5px] font-semibold text-[#5c6168]"
        >
          {going.totalCount} Going
        </h2>

        <div className="mt-3 flex items-center -space-x-1.5">
          {going.featured.map((attendee) => (
            <Image
              key={attendee.id}
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={26}
              height={26}
              className="size-[26px] rounded-full object-cover ring-2 ring-[#f3f5f7]"
            />
          ))}
        </div>

        <p className="mt-2 text-[13px] text-[#5c6168]">{going.summaryText}</p>
      </section>

      {/* Support actions */}
      <div className="mt-5">
        <EventSupportDialogs
          eventTitle={eventTitle}
          hostNames={hosts.map((host) => host.name)}
        />
      </div>
    </div>
  );
}

function XSocialMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-3.5"
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
