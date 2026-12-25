import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/utils/cn';
import type { EventRegistration, EventTicket } from '@/types/event';
import { InviteFriend } from './message-dialogs';
import { CancelRegistration, RegisterAgain } from './registration-status';
import { Reminder } from './reminder';
import { TicketPass } from './ticket-pass';

type RegistrationProps = {
  registration: EventRegistration;
  startsIn: string;
  ticket: EventTicket;
};

const card = 'rounded-xl bg-[#f8f8fa] p-[19px] text-[#5c6168] shadow-[0_1px_4px_#0002]';

export function Registration({ registration, startsIn, ticket }: RegistrationProps) {
  if (registration.status === 'cancelled') {
    return (
      <section className={card}>
        <h2 className="mb-3 text-xl font-bold">Registration Cancelled</h2>
        <RegisterAgain />
      </section>
    );
  }

  const { eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl } = ticket;
  const { confirmationMessage, attendeeAvatarUrl, readiness } = registration;
  const [beforeEmail, afterEmail] = confirmationMessage.split(registration.attendeeEmail);

  return (
    <section className={card}>
      <div className="mb-2.5 flex items-start justify-between">
        <Image unoptimized src={attendeeAvatarUrl} alt={registration.attendeeName} width={40} height={40} className="rounded-full" />
        <p className="rounded-full bg-black/3 px-2.5 py-1 text-[13px] leading-[18px] font-medium">
          Starting in <span className="text-[#ab490d]">{startsIn}</span>
        </p>
      </div>
      <h2 className="text-[22px] leading-[30px] font-[650] tracking-tight text-[#131517]">You’re In</h2>
      <p className="tracking-[-0.025em]">
        {beforeEmail}
        {afterEmail !== undefined && <strong className="font-semibold">{registration.attendeeEmail}</strong>}
        {afterEmail}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href="/api/calendar"
          download
          className={cn(buttonVariants({ variant: 'secondary' }), 'h-11 gap-1.5 bg-[#f0eff2] px-3 text-[#5c6168] md:h-[30px]')}
        >
          <CalendarPlus size={16} /> Add to Calendar
        </a>
        <TicketPass ticket={{ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }} />
        <span className="grid size-11 place-items-center rounded-lg bg-[#f0eff2] md:size-[30px]">
          <Image src="/images/apple-wallet.svg" width={15} height={13} alt="Apple Wallet" />
        </span>
        <div className="md:ml-auto"><InviteFriend /></div>
      </div>

      <p className="mt-3 text-sm">
        No longer able to attend? Notify the host by <CancelRegistration />.
      </p>
      <Reminder readiness={readiness} />
    </section>
  );
}
