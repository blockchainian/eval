import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import { ContactHostDialog } from '@/features/event-detail/contact-host-dialog';
import { ReportEventDialog } from '@/features/event-detail/report-event-dialog';
import { SubscribeToggle } from '@/features/event-detail/subscribe-toggle';
import type {
  CommunityInfo,
  EventGoingSummary,
  HostPerson,
} from '@/types/event';

interface EventSidebarProps {
  eventSlug: string;
  eventTitle: string;
  presentedBy: CommunityInfo;
  hostedBy: HostPerson[];
  going: EventGoingSummary;
}

export function EventSidebar({
  eventSlug,
  eventTitle,
  presentedBy,
  hostedBy,
  going,
}: EventSidebarProps) {
  return (
    <aside className="flex flex-col gap-6">
      <section aria-label="Presented by">
        <div className="flex items-center justify-between gap-3">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-w-0 items-center gap-3"
          >
            <Image
              src={presentedBy.logoUrl}
              alt={presentedBy.name}
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-[8px] object-cover ring-1 ring-black/[0.06]"
            />

            <div className="min-w-0">
              <p className="text-[12px] leading-tight text-[var(--text-secondary)]">
                Presented by
              </p>
              <p className="mt-0.5 flex items-center gap-0.5 truncate text-[14px] leading-tight font-semibold text-[var(--text-primary)] group-hover:underline">
                <span className="truncate">{presentedBy.name}</span>
                <ChevronRight
                  className="size-3.5 shrink-0 text-[var(--text-tertiary)]"
                  aria-hidden="true"
                />
              </p>
            </div>
          </a>

          <SubscribeToggle
            slug={eventSlug}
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
            className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] md:size-7 md:justify-start"
          >
            <Globe className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section aria-labelledby="hosted-by-heading">
        <h2
          id="hosted-by-heading"
          className="border-b border-[var(--border-subtle)] pb-2.5 text-[13.5px] font-semibold text-[var(--text-secondary)]"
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
                  width={24}
                  height={24}
                  className="size-6 shrink-0 rounded-full object-cover ring-1 ring-black/[0.08]"
                />
                <span className="truncate text-[14px] font-semibold text-[var(--text-primary)]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] md:size-7"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="size-3.5"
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
          className="border-b border-[var(--border-subtle)] pb-2.5 text-[13.5px] font-semibold text-[var(--text-secondary)]"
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
              className="size-[26px] rounded-full object-cover ring-2 ring-[var(--surface-canvas)]"
            />
          ))}
        </div>

        <p className="mt-2.5 text-[13px] leading-snug text-[var(--text-secondary)]">
          {going.summaryText}
        </p>
      </section>

      <div className="flex flex-col items-start gap-1 md:gap-2">
        <ContactHostDialog slug={eventSlug} eventTitle={eventTitle} />
        <ReportEventDialog slug={eventSlug} eventTitle={eventTitle} />
      </div>
    </aside>
  );
}
