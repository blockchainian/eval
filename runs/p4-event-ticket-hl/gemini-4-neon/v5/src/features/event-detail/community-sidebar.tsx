import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import {
  ContactHostDialog,
  ReportEventDialog,
} from '@/features/event-detail/host-action-dialogs';
import { SubscribeButton } from '@/features/event-detail/subscribe-button';
import type { EventDetail } from '@/types/event';

interface CommunitySidebarProps {
  eventSlug: string;
  eventTitle: string;
  presentedBy: EventDetail['presentedBy'];
  hostedBy: EventDetail['hostedBy'];
  going: EventDetail['going'];
}

export function CommunitySidebar({
  eventSlug,
  eventTitle,
  presentedBy,
  hostedBy,
  going,
}: CommunitySidebarProps) {
  return (
    <aside aria-label="Event community and attendees" className="mt-[22px] w-full md:w-[330px]">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative size-[32px] shrink-0 overflow-hidden rounded-[8px] ring-1 ring-black/8">
              <Image
                src={presentedBy.logoUrl}
                alt={presentedBy.name}
                width={32}
                height={32}
                className="size-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <p className="text-[12px] leading-[1.2] text-[#686d75]">
                Presented by
              </p>
              <a
                href={presentedBy.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-flex items-center gap-0.5 text-[15px] leading-[1.25] font-semibold text-[#131517] transition-colors hover:underline"
              >
                <span className="truncate">{presentedBy.name}</span>
                <ChevronRight
                  className="size-3.5 shrink-0 text-[#8a8f97]"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          <SubscribeButton
            slug={eventSlug}
            communityName={presentedBy.name}
            initialSubscribed={presentedBy.isSubscribed}
          />
        </div>

        <p className="mt-3.5 text-[13.5px] leading-[1.48] text-[#5c6168]">
          {presentedBy.description}
        </p>

        <div className="mt-3">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${presentedBy.name} website`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#8a8f97] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0 md:size-5 md:justify-start"
          >
            <Globe className="size-4 stroke-[1.75]" aria-hidden="true" />
          </a>
        </div>
      </div>

      <section aria-labelledby="hosted-by-heading" className="mt-6">
        <h2
          id="hosted-by-heading"
          className="text-[13.5px] font-medium text-[#5c6168]"
        >
          Hosted By
        </h2>
        <hr className="mt-2.5 border-0 border-t border-[#e4e6e9]" />

        <ul className="mt-3 flex flex-col gap-3">
          {hostedBy.map((host) => (
            <li
              key={host.id}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative size-6 shrink-0 overflow-hidden rounded-full">
                  <Image
                    src={host.avatarUrl}
                    alt={host.name}
                    width={24}
                    height={24}
                    className="size-full object-cover"
                  />
                </div>
                <span className="truncate text-[14.5px] font-semibold text-[#131517]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#8a8f97] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0 md:size-5"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="size-[13px]"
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

      <section aria-labelledby="going-heading" className="mt-[26px]">
        <h2
          id="going-heading"
          className="text-[13.5px] font-medium text-[#5c6168]"
        >
          {going.totalCount} Going
        </h2>
        <hr className="mt-2.5 border-0 border-t border-[#e4e6e9]" />

        <div className="mt-3.5 flex items-center -space-x-[10px]">
          {going.featured.map((person) => (
            <div
              key={person.id}
              className="relative size-6 overflow-hidden rounded-full ring-2 ring-[#f3f5f7]"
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

        <p className="mt-2.5 text-[13px] leading-[1.4] text-[#5c6168]">
          {going.summaryText}
        </p>
      </section>

      <div className="mt-6 flex flex-col items-start gap-2 md:gap-2.5">
        <ContactHostDialog slug={eventSlug} eventTitle={eventTitle} />
        <ReportEventDialog slug={eventSlug} eventTitle={eventTitle} />
      </div>
    </aside>
  );
}
