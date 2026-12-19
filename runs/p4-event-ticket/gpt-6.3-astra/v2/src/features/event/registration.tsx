import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventDetail, EventTicket } from '@/types/event';
import { TicketPass } from './ticket-pass';
import { Reminder } from './preferences';
import { MessageDialog } from './message-dialog';
import { RegistrationControl, Wallet } from './registration-controls';

export function Registration({ event, ticket }: { event: EventDetail; ticket: EventTicket }) {
  const { registration, schedule } = event;
  const { attendeeEmail, confirmationMessage, status } = registration;
  const [before, after] = confirmationMessage.split(attendeeEmail);

  return (
    <section className="registration">
      <div className="card-body">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Image
            src={registration.attendeeAvatarUrl}
            width={44}
            height={44}
            alt={registration.attendeeName}
            className="rounded-full"
          />
          <span className="countdown">
            Starting in <strong>{schedule.startsInLabel}</strong>
          </span>
        </div>
        {status === 'going' ? (
          <>
            <h2>You&apos;re In</h2>
            <p className="secondary wrap-anywhere">
              {before}
              {after !== undefined && <strong>{attendeeEmail}</strong>}
              {after}
            </p>
            <div className="actions">
              <a
                className={buttonVariants({ variant: 'secondary', className: 'control' })}
                href="/api/calendar"
                download
              >
                <CalendarPlus size={17} />
                Add to Calendar
              </a>
              <TicketPass
                ticket={{
                  eventTitle: ticket.eventTitle,
                  attendeeName: ticket.attendeeName,
                  attendeeEmail: ticket.attendeeEmail,
                  qrCodeImageUrl: ticket.qrCodeImageUrl,
                }}
              />
              <Wallet />
              <MessageDialog kind="invite" />
            </div>
            <p className="secondary text-[13px]">
              No longer able to attend? Notify the host by <RegistrationControl going />.
            </p>
          </>
        ) : (
          <>
            <h2>Registration Canceled</h2>
            <p className="secondary">Your ticket is no longer valid.</p>
            <RegistrationControl going={false} />
          </>
        )}
      </div>
      <Reminder readiness={registration.readiness} />
    </section>
  );
}
