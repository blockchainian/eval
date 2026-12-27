import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { CommunitySubscribeToggle } from '@/features/event-detail/community-subscribe-toggle';
import { CommunitySupportDialogs } from '@/features/event-detail/community-support-dialogs';
import type { EventDetail } from '@/types/event';

interface EventSidebarMetaProps {
  eventTitle: string;
  presentedBy: EventDetail['presentedBy'];
  hostedBy: EventDetail['hostedBy'];
  going: EventDetail['going'];
}

export function EventSidebarMeta({
  eventTitle,
  presentedBy,
  hostedBy,
  going,
}: EventSidebarMetaProps) {
  return (
    <aside
      aria-label="Event community, hosts, and attendees"
      className="mx-auto w-full max-w-[330px] space-y-6 md:mx-0"
    >
      {/* Presented By */}
      <section aria-label="Presented by" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src={presentedBy.logoUrl}
              alt={presentedBy.name}
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-[9px] object-cover"
            />
            <div className="min-w-0">
              <p className="text-[12px] leading-[1.2] text-[#5c6168]">
                Presented by
              </p>
              <a
                href={presentedBy.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-0.5 inline-flex items-center gap-0.5 text-[14px] leading-[1.3] font-semibold text-[#131517] transition-colors hover:text-[#3d4147]"
              >
                <span className="truncate">{presentedBy.name}</span>
                <ChevronRight
                  className="size-3.5 shrink-0 text-[#5c6168] transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          <CommunitySubscribeToggle
            communityName={presentedBy.name}
            initialSubscribed={presentedBy.isSubscribed}
          />
        </div>

        <p className="text-[13px] leading-[1.5] text-[#5c6168]">
          {presentedBy.description}
        </p>

        <div>
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${presentedBy.name} website`}
            className="inline-flex size-7 max-md:size-11 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
          >
            <Globe className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Hosted By */}
      <section aria-labelledby="hosted-by-heading">
        <h2
          id="hosted-by-heading"
          className="border-b border-[rgba(19,21,23,0.08)] pb-2.5 text-[13px] font-semibold text-[#5c6168]"
        >
          Hosted By
        </h2>

        <ul className="mt-3.5 space-y-3">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Image
                  src={host.avatarUrl}
                  alt={host.name}
                  width={24}
                  height={24}
                  className="size-6 shrink-0 rounded-full object-cover"
                />
                <span className="truncate text-[14px] font-medium text-[#131517]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex size-7 max-md:size-11 shrink-0 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
                >
                  <XBrandIcon className="size-3.5" />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {/* Going */}
      <section aria-labelledby="going-heading">
        <h2
          id="going-heading"
          className="border-b border-[rgba(19,21,23,0.08)] pb-2.5 text-[13px] font-semibold text-[#5c6168]"
        >
          {going.totalCount} Going
        </h2>

        <div className="mt-3.5 flex items-center -space-x-1.5">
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

        <p className="mt-2.5 text-[13px] leading-[1.45] text-[#5c6168]">
          {going.summaryText}
        </p>
      </section>

      {/* Support links */}
      <CommunitySupportDialogs eventTitle={eventTitle} />
    </aside>
  );
}

function XBrandIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
      <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
    </svg>
  );
}
