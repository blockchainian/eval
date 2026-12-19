import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { HostActions } from '@/features/event-detail/components/host-actions';
import { SubscribeToggle } from '@/features/event-detail/components/subscribe-toggle';
import type { EventDetail } from '@/types/event';

interface EventSidebarProps {
  eventTitle: string;
  presentedBy: EventDetail['presentedBy'];
  hostedBy: EventDetail['hostedBy'];
  going: EventDetail['going'];
}

export function EventSidebar({
  eventTitle,
  presentedBy,
  hostedBy,
  going,
}: EventSidebarProps) {
  return (
    <aside aria-label="Event community and attendees" className="space-y-6">
      <section id="presented-by" aria-labelledby="presented-by-heading">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image
              src={presentedBy.logoUrl}
              alt={`${presentedBy.name} logo`}
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-[9px] object-cover ring-1 ring-black/[0.06]"
            />
            <div className="min-w-0">
              <p className="text-[11.5px] leading-tight text-[#5c6168]">
                Presented by
              </p>
              <h2
                id="presented-by-heading"
                className="mt-0.5 flex items-center gap-0.5 text-[14px] leading-tight font-semibold text-[#131517]"
              >
                <a
                  href={presentedBy.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 truncate hover:underline"
                >
                  <span className="truncate">{presentedBy.name}</span>
                  <ChevronRight
                    className="size-3.5 shrink-0 text-[#5c6168]"
                    aria-hidden="true"
                  />
                </a>
              </h2>
            </div>
          </div>

          <SubscribeToggle
            communityName={presentedBy.name}
            initialSubscribed={presentedBy.isSubscribed}
          />
        </div>

        <p className="mt-3 text-[13px] leading-[1.55] text-[#5c6168]">
          {presentedBy.description}
        </p>

        <div className="mt-2.5">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${presentedBy.name} website`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:text-[#131517] md:size-6 md:min-h-0 md:min-w-0 md:justify-start"
          >
            <Globe className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section aria-labelledby="hosted-by-heading">
        <h2
          id="hosted-by-heading"
          className="border-b border-black/[0.08] pb-2 text-[13px] font-medium text-[#5c6168]"
        >
          Hosted By
        </h2>
        <ul className="mt-3 space-y-2.5">
          {hostedBy.map((host) => (
            <li
              key={host.id}
              className="flex items-center justify-between gap-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Image
                  src={host.avatarUrl}
                  alt={host.name}
                  width={26}
                  height={26}
                  className="size-[26px] shrink-0 rounded-full object-cover ring-1 ring-black/10"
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
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:text-[#131517] md:size-7 md:min-h-0 md:min-w-0"
                >
                  <svg
                    width="14"
                    height="14"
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

      <section aria-labelledby="going-heading">
        <h2
          id="going-heading"
          className="border-b border-black/[0.08] pb-2 text-[13px] font-medium text-[#5c6168]"
        >
          {going.totalCount} Going
        </h2>
        <div className="mt-3">
          <div className="flex items-center -space-x-1.5">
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
          <p className="mt-2.5 text-[13px] leading-snug text-[#5c6168]">
            {going.summaryText}
          </p>
        </div>
      </section>

      <HostActions eventTitle={eventTitle} />
    </aside>
  );
}
