import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { ContactHostDialog } from '@/features/event-detail/components/contact-host-dialog';
import { ReportEventDialog } from '@/features/event-detail/components/report-event-dialog';
import { SubscribeToggle } from '@/features/event-detail/components/subscribe-toggle';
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
    <div className="flex flex-col">
      <section id="community" aria-label="Presented by community">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative size-9 shrink-0 overflow-hidden rounded-lg ring-1 ring-black/[0.08]">
              <Image
                src={presentedBy.logoUrl}
                alt={presentedBy.name}
                width={36}
                height={36}
                className="size-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <p className="text-[12px] leading-tight text-[var(--text-secondary)]">
                Presented by
              </p>
              <a
                href={presentedBy.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-0.5 text-[14.5px] font-semibold leading-snug text-[var(--text-primary)] hover:underline"
              >
                <span className="truncate">{presentedBy.name}</span>
                <ChevronRight
                  className="size-3.5 shrink-0 text-[var(--text-tertiary)]"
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

        <p className="mt-3 text-[13.5px] leading-[1.55] text-[var(--text-secondary)]">
          {presentedBy.description}
        </p>

        <div className="mt-2">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${presentedBy.name} website`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] md:min-h-7 md:min-w-7 md:justify-start"
          >
            <Globe className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section aria-labelledby="hosted-by-heading" className="mt-6">
        <h2
          id="hosted-by-heading"
          className="border-b border-[var(--border-subtle)] pb-2.5 text-[13.5px] font-medium text-[var(--text-secondary)]"
        >
          Hosted By
        </h2>

        <ul className="mt-3 flex flex-col gap-2.5">
          {hostedBy.map((host) => (
            <li
              key={host.id}
              className="flex items-center justify-between gap-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative size-6 shrink-0 overflow-hidden rounded-full ring-1 ring-black/[0.08]">
                  <Image
                    src={host.avatarUrl}
                    alt={host.name}
                    width={24}
                    height={24}
                    className="size-full object-cover"
                  />
                </div>
                <span className="truncate text-[14.5px] font-medium text-[var(--text-primary)]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] md:min-h-7 md:min-w-7"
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

      <section aria-labelledby="going-heading" className="mt-6">
        <h2
          id="going-heading"
          className="border-b border-[var(--border-subtle)] pb-2.5 text-[13.5px] font-medium text-[var(--text-secondary)]"
        >
          {going.totalCount} Going
        </h2>

        <div className="mt-3 flex items-center -space-x-1.5">
          {going.featured.map((attendee) => (
            <div
              key={attendee.id}
              className="relative size-6 shrink-0 overflow-hidden rounded-full ring-2 ring-[var(--surface-canvas)]"
            >
              <Image
                src={attendee.avatarUrl}
                alt={attendee.name}
                width={24}
                height={24}
                className="size-full object-cover"
              />
            </div>
          ))}
        </div>

        <p className="mt-2 text-[13px] leading-snug text-[var(--text-secondary)]">
          {going.summaryText}
        </p>
      </section>

      <div className="mt-5 flex flex-col items-start gap-2">
        <ContactHostDialog eventTitle={eventTitle} />
        <ReportEventDialog eventTitle={eventTitle} />
      </div>
    </div>
  );
}
