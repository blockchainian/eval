import Image from 'next/image';
import type { ReactNode } from 'react';
import { ArrowUpRight, CalendarPlus, ChevronRight, Globe, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { SubscriptionButton, ReminderDialog } from './preferences';
import {
  CancelDialog,
  ContactDialog,
  InviteDialog,
  ReportDialog,
  RestoreButton,
} from './registration-actions';

const sectionHeading = 'border-b border-subtle pb-2.5 text-sm font-semibold text-secondary';

export function EventOverview({ event, children }: { event: EventDetail; children: ReactNode }) {
  const { featuredIn, title, schedule, venue, registration, about } = event;

  return (
    <>
      <a
        href={featuredIn.href}
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-black/[.03] px-1.5 align-top text-[13px] md:h-7"
      >
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} />
        <span>
          <span className="text-secondary">{featuredIn.label}</span>{' '}
          <strong className="font-semibold">{featuredIn.region}</strong>
        </span>
        <ChevronRight size={14} className="text-muted" />
      </a>
      <h1 className="mt-2 text-4xl leading-[1.15] font-semibold tracking-[-.032em] lg:text-[47px] lg:leading-[1.15]">
        {title}
      </h1>

      <div className="mt-[22px] flex items-center gap-4">
        <div
          aria-hidden
          className="size-10 overflow-hidden rounded-lg border border-subtle text-center font-semibold text-secondary"
        >
          <div className="bg-black/5 text-[8px]/[15px]">{schedule.monthShort}</div>
          {schedule.dayOfMonth}
        </div>
        <div>
          <time dateTime={schedule.startAt} className="block font-semibold">
            {schedule.displayDate}
          </time>
          <p className="text-sm text-secondary">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <a href={venue.mapUrl} className="mt-4 flex items-center gap-4" title={venue.address}>
        <span className="grid size-10 place-items-center rounded-lg border border-subtle text-secondary">
          <MapPin size={22} />
        </span>
        <div>
          <div className="flex items-center gap-1 font-semibold">
            {venue.name}
            <ArrowUpRight size={16} className="text-muted" />
          </div>
          <p className="text-sm text-secondary">{venue.city}</p>
        </div>
      </a>

      <section className="mt-6 rounded-xl bg-[var(--surface-card)] shadow-sm ring-1 ring-black/[.025]">
        {registration.status === 'going' ? (
          <>
            <div className="p-[19px] pb-[17px]">
              <div className="flex items-start justify-between">
                <Image
                  src={registration.attendeeAvatarUrl}
                  alt={registration.attendeeName}
                  width={40}
                  height={40}
                  className="rounded-full"
                />
                <span className="rounded-full bg-[#eff1f3] px-2 py-1 text-[13px]/[18px] font-medium text-secondary">
                  Starting in{' '}
                  <span className="text-[var(--accent-countdown)]">{schedule.startsInLabel}</span>
                </span>
              </div>
              <h2 className="mt-3 text-[22px]/7 font-bold tracking-[-.04em]">You’re In</h2>
              <p className="mt-0.5 leading-[22px] wrap-anywhere text-secondary">
                {registration.confirmationMessage}
              </p>

              <div className="mt-[17px] flex flex-wrap items-center gap-2 text-sm font-medium text-secondary">
                <a
                  href="/api/calendar"
                  download
                  className="flex h-11 items-center gap-1.5 rounded-lg bg-[#f0eff2] px-3 hover:bg-neutral-200 md:h-[30px]"
                >
                  <CalendarPlus size={15} />
                  Add to Calendar
                </a>
                {children}
                <span className="grid size-11 place-items-center rounded-lg bg-[#f0eff2] md:size-[30px]">
                  <Image
                    src="/images/apple-wallet.svg"
                    alt="Apple Wallet"
                    width={15}
                    height={13}
                    className="opacity-70"
                  />
                </span>
                <InviteDialog />
              </div>

              <p className="mt-3 text-sm text-secondary">
                No longer able to attend? Notify the host by <CancelDialog />.
              </p>
            </div>
            <ReminderDialog readiness={registration.readiness} />
          </>
        ) : (
          <div className="space-y-3 p-5">
            <h2 className="text-xl font-bold">Registration Cancelled</h2>
            <RestoreButton />
          </div>
        )}
      </section>

      <section className="mt-6 tracking-[-.024em]">
        <h2 className={sectionHeading}>{about.heading}</h2>
        {about.blocks.map((block, index) => {
          const Tag = block.type === 'subheading' ? 'h3' : 'p';
          const followsHeading = about.blocks[index - 1]?.type === 'subheading';
          const spacing = index === 0 ? 'mt-4' : 'mt-5';

          return (
            <Tag key={block.id} className={followsHeading ? undefined : spacing}>
              {block.segments.map(({ text, href, bold }, idx) => {
                const content = bold ? (
                  <strong className="tracking-[-.015em]">{text}</strong>
                ) : (
                  text
                );
                if (href) {
                  return (
                    <a
                      key={idx}
                      href={href}
                      className="text-secondary underline decoration-subtle underline-offset-4 max-md:inline-flex max-md:min-h-11 max-md:items-center"
                    >
                      {content}
                    </a>
                  );
                }
                return <span key={idx}>{content}</span>;
              })}
            </Tag>
          );
        })}
      </section>
    </>
  );
}

export function EventCommunity({ event }: { event: EventDetail }) {
  const { presentedBy: community, hostedBy, going } = event;

  return (
    <aside className="space-y-6">
      <section>
        <div className="flex items-center justify-between gap-2">
          <a href={community.websiteUrl} className="flex min-h-11 items-center gap-3 md:min-h-0">
            <Image src={community.logoUrl} alt="" width={32} height={32} className="rounded-lg" />
            <div>
              <div className="text-xs text-secondary">Presented by</div>
              <h2 className="flex items-center gap-0.5 font-semibold">
                {community.name}
                <ChevronRight size={15} className="text-muted" />
              </h2>
            </div>
          </a>
          <SubscriptionButton isSubscribed={community.isSubscribed} />
        </div>
        <p className="mt-3 text-sm/[21px] text-secondary">{community.description}</p>
        <a
          href={community.websiteUrl}
          aria-label="Community website"
          className="mt-2 grid size-11 items-center text-muted md:size-5"
        >
          <Globe size={16} />
        </a>
      </section>

      <section>
        <h2 className={sectionHeading}>Hosted By</h2>
        <ul className="mt-4 space-y-3.5">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex items-center gap-2 font-semibold">
              <Image src={host.avatarUrl} alt="" width={24} height={24} className="rounded-full" />
              {host.name}
              {host.socialLinks.x && (
                <a
                  href={host.socialLinks.x}
                  aria-label={`${host.name} on X`}
                  className="ml-auto grid size-11 place-items-center text-muted md:size-4"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" width="16" aria-hidden>
                    <path d="M18.9 2H22l-7.6 8.7L23.4 22h-7l-5.5-7.2L4.6 22H1.5l8-9.2L.9 2H8l5 6.6L18.9 2Zm-1.4 18h2L7 3.9H4.8L17.5 20Z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={sectionHeading}>{going.totalCount} Going</h2>
        <div className="mt-4 flex -space-x-2.5">
          {going.featured.map((person) => (
            <Image
              key={person.id}
              src={person.avatarUrl}
              alt={person.name}
              width={24}
              height={24}
              className="rounded-full ring-2 ring-white"
            />
          ))}
        </div>
        <p className="mt-2 text-sm text-secondary">{going.summaryText}</p>
      </section>

      <div className="flex flex-col items-start gap-2 text-sm font-medium text-muted">
        <ContactDialog />
        <ReportDialog />
      </div>
    </aside>
  );
}
