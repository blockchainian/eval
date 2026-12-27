import Image from 'next/image';
import { ArrowUpRight, CalendarPlus, ChevronRight, MapPin } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventDetail, EventTicket } from '@/types/event';
import { CancelRegistrationDialog, InviteDialog, RegisterAgainButton, ReminderDialog } from './event-dialogs';
import { TicketPass } from './ticket-pass';

type EventDetailsProps = { event: EventDetail; ticket: EventTicket };

export function EventDetails({ event, ticket }: EventDetailsProps) {
  const { featuredIn, schedule, venue, about } = event;

  return (
    <article id="event" className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
      <a href={featuredIn.href} className="flex min-h-11 w-fit items-center gap-2 rounded-lg bg-black/3 px-1.5 text-[13px] md:min-h-7">
        <Image src={featuredIn.iconUrl} alt="" width={17} height={17} className="rounded-sm" />
        <span><span className="text-[#666b70]">{featuredIn.label}</span> <strong className="font-semibold">{featuredIn.region}</strong></span>
        <ChevronRight size={14} className="text-[#878c94]" />
      </a>
      <h1 className="mt-2 text-[36px]/[1.15] font-semibold tracking-[-0.035em] lg:text-[46px]/[55px] lg:tracking-[-0.018em]">{event.title}</h1>

      <div id="schedule" className="mt-5 grid gap-3">
        <div className="flex items-center gap-4">
          <div aria-hidden="true" className="grid size-10 shrink-0 overflow-hidden rounded-lg border border-black/6 text-center font-medium text-[#5c6168]">
            <span className="bg-black/5 text-[9px]/3.5 font-semibold">{schedule.monthShort}</span>
            <span className="leading-6">{schedule.dayOfMonth}</span>
          </div>
          <div>
            <time dateTime={schedule.startAt} className="font-semibold tracking-[-0.02em]">{schedule.displayDate}</time>
            <p className="mt-0.5 text-sm tracking-[-0.01em] text-[#5c6168]">{schedule.displayTimeRange}</p>
          </div>
        </div>
        <a className="flex min-h-11 w-fit items-center gap-4" href={venue.mapUrl} title={venue.address}>
          <span className="grid size-10 place-items-center rounded-lg border border-black/6 text-[#5c6168]"><MapPin size={21} /></span>
          <div>
            <p className="flex items-center gap-1 font-semibold tracking-[-0.02em]">{venue.name}<ArrowUpRight size={15} className="text-[#878c94]" /></p>
            <p className="mt-0.5 text-sm tracking-[-0.01em] text-[#5c6168]">{venue.city}</p>
          </div>
        </a>
      </div>

      <RegistrationCard event={event} ticket={ticket} />

      <section className="mt-[23px]">
        <h2 className="mb-4 border-b border-black/6 pb-2 text-sm/5.25 font-medium text-[#5c6168]">{about.heading}</h2>
        {about.blocks.map((block) => {
          const Block = block.type === 'subheading' ? 'h3' : 'p';
          return (
            <Block key={block.id} className={block.type === 'subheading' ? 'tracking-[-0.012em]' : 'mb-5 tracking-[-0.022em] last:mb-0'}>
              {block.segments.map(({ text, href, bold }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                return href ? (
                  <a key={index} href={href} className="text-[#606a75] underline decoration-black/10 underline-offset-4 max-md:inline-flex max-md:min-h-11 max-md:items-center">{content}</a>
                ) : <span key={index}>{content}</span>;
              })}
            </Block>
          );
        })}
      </section>
    </article>
  );
}

function RegistrationCard({ event, ticket }: EventDetailsProps) {
  const { registration, schedule } = event;
  const cardStyle = 'mt-[25px] rounded-xl bg-[#f8f8fa] p-[18px] shadow-[0_1px_4px_#0000001a]';
  if (registration.status === 'cancelled') {
    return (
      <section className={cardStyle}>
        <h2 className="mb-4 text-xl font-bold">Registration cancelled</h2>
        <RegisterAgainButton />
      </section>
    );
  }

  const [beforeEmail, afterEmail] = registration.confirmationMessage.split(registration.attendeeEmail);

  return (
    <section className={cardStyle}>
      <div className="flex items-start justify-between">
        <Image src={registration.attendeeAvatarUrl} alt={registration.attendeeName} width={40} height={40} className="rounded-full" />
        <span className="rounded-full bg-black/3 px-2.5 py-1 text-[13px]/4.5 font-medium text-[#5c6168]">
          Starting in <span className="text-[#c85d17]">{schedule.startsInLabel}</span>
        </span>
      </div>

      <h2 className="mt-3 text-[22px]/7 font-bold tracking-[-0.035em]">You’re In</h2>
      <p className="mt-px tracking-[-0.025em] text-[#5c6168] [overflow-wrap:anywhere]">
        {beforeEmail}{afterEmail !== undefined && <strong className="font-semibold">{registration.attendeeEmail}</strong>}{afterEmail}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href="/api/calendar" download className={buttonVariants({
          variant: 'secondary',
          className: 'h-11 gap-1.5 bg-[#f0eff2] px-[11px] text-[#606365] md:h-[30px]',
        })}>
          <CalendarPlus size={16} />Add to Calendar
        </a>
        <TicketPass
          eventTitle={ticket.eventTitle}
          attendeeName={ticket.attendeeName}
          attendeeEmail={ticket.attendeeEmail}
          qrCodeImageUrl={ticket.qrCodeImageUrl}
        />
        <span className="grid size-11 place-items-center rounded-lg bg-[#f0eff2] md:size-[30px]">
          <Image src="/images/apple-wallet.svg" alt="Apple Wallet" width={16} height={14} />
        </span>
        <div className="md:ml-auto"><InviteDialog /></div>
      </div>
      <p className="mt-3 text-sm/5.25 tracking-[-0.013em] text-[#5c6168]">
        No longer able to attend? Notify the host by <CancelRegistrationDialog />.
      </p>

      <div className="mt-[15px] border-t border-black/5 pt-4">
        <ReminderDialog readiness={registration.readiness} />
      </div>
    </section>
  );
}
