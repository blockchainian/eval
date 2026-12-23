import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import type { EventRegistration, EventTicket } from '@/types/event';
import { InviteFriend } from './feedback';
import { Ticket } from './ticket';
import { CancelRegistration, RegisterAgain, Reminder } from './registration-controls';

interface RegistrationProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsIn: string;
}

export function Registration({ registration, ticket, startsIn }: RegistrationProps) {
  const card = 'rounded-xl bg-[#f8f8fa]/90 p-[19px] shadow-[0_1px_4px_#0002] ring-1 ring-black/[.02]';

  if (registration.status === 'cancelled') {
    return (
      <section className={card}>
        <h2 className="mb-4 text-xl font-bold">Registration cancelled</h2>
        <RegisterAgain />
      </section>
    );
  }

  const [beforeEmail, afterEmail] = registration.confirmationMessage.split(registration.attendeeEmail);

  return (
    <section className={card + ' pb-0'}>
      <div className="flex items-start justify-between">
        <Image unoptimized className="rounded-full" src={registration.attendeeAvatarUrl} alt={registration.attendeeName} width={40} height={40} />
        <span className="rounded-full bg-black/[.03] px-2.5 py-1 text-[13px] leading-[18px] text-[#5c6168]">
          Starting in <strong className="font-semibold text-[#ad4706]">{startsIn}</strong>
        </span>
      </div>

      <h2 className="mt-3 text-[22px] leading-[26px] font-[670] tracking-[-.035em]">You’re In</h2>
      <p className="mt-1 leading-[23px] tracking-[-.022em] text-[#5c6168] [overflow-wrap:anywhere]">
        {beforeEmail}
        {afterEmail !== undefined && <strong className="font-[570]">{registration.attendeeEmail}</strong>}
        {afterEmail}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a className="event-action" download href="/api/calendar"><CalendarPlus size={15} />Add to Calendar</a>
        {ticket.status === 'valid' && <Ticket ticket={ticket} />}
        <span className="event-action px-0" aria-hidden>
          <Image src="/images/apple-wallet.svg" width={15} height={13} alt="" className="opacity-60" />
        </span>
        <InviteFriend />
      </div>

      <p className="mt-3 text-sm leading-[21px] text-[#5c6168]">
        No longer able to attend? Notify the host by <CancelRegistration />.
      </p>

      <Reminder readiness={registration.readiness} />
    </section>
  );
}
