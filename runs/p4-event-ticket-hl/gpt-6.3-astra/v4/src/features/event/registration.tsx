import { DialogTitle } from '@/components/ui/dialog';
import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { MessageDialog, RegistrationChange, Reminder } from './controls';
import { TicketPass } from './ticket-pass';

interface RegistrationProps {
  registration: EventRegistration;
  countdown: string;
  ticket: EventTicket;
}

export function Registration({ registration, countdown, ticket }: RegistrationProps) {
  if (registration.status === 'cancelled') {
    return (
      <section className="registration">
        <h2 className="mb-4">Registration Cancelled</h2>
        <RegistrationChange cancelled />
      </section>
    );
  }

  const [before, after] = registration.confirmationMessage.split(registration.attendeeEmail);
  return (
    <section className="registration">
      <div className="flex justify-between items-start">
        <Image
          unoptimized
          className="rounded-full"
          width={40}
          height={40}
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
        />
        <span className="bg-black/3 rounded-full text-[13px] leading-[26px] px-2 muted">
          Starting in <b className="font-medium text-[#aa4500]">{countdown}</b>
        </span>
      </div>
      <h2 className="mt-3">You’re In</h2>
      <p className="mt-0.5 muted wrap-anywhere">
        {before}
        {after !== undefined && (
          <>
            <b className="font-medium">{registration.attendeeEmail}</b>
            {after}
          </>
        )}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a
          className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'action' })}
          href="/api/calendar"
          download
        >
          <CalendarPlus size={15} />
          Add to Calendar
        </a>
        {ticket.status === 'valid' && (
          <TicketPass>
            <div className="grid h-[276px] place-items-center rounded-2xl border-2 border-dashed border-black/8">
              <Image
                unoptimized
                src={ticket.qrCodeImageUrl}
                width={200}
                height={200}
                alt="Ticket QR code"
              />
            </div>
            <DialogTitle className="mt-4 text-lg">{ticket.eventTitle}</DialogTitle>
            <dl className="-mx-7 mt-3 border-t-2 border-dotted border-black/8 px-7 pt-2.5 grid grid-cols-2 gap-2">
              <div>
                <dt>Name</dt>
                <dd>{ticket.attendeeName}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd>
              </div>
            </dl>
          </TicketPass>
        )}
        <MessageDialog kind="invite" />
      </div>
      <div className="muted text-sm mt-3">
        No longer able to attend? Notify the host by <RegistrationChange cancelled={false} />.
      </div>
      <Reminder readiness={registration.readiness} />
    </section>
  );
}
