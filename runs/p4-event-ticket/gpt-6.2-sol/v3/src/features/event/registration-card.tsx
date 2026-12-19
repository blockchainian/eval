import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { CancelDialog, InviteDialog, ReminderDialog, RestoreButton } from './mutation-controls';
import { TicketDialog } from './ticket-dialog';

export function RegistrationCard({
  registration, ticket, startsInLabel,
}: {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}) {
  const { attendeeEmail, confirmationMessage, readiness } = registration;
  const [beforeEmail, afterEmail] = confirmationMessage.split(attendeeEmail, 2);
  const pass = {
    qrCodeImageUrl: ticket.qrCodeImageUrl,
    eventTitle: ticket.eventTitle,
    attendeeName: ticket.attendeeName,
    attendeeEmail: ticket.attendeeEmail,
  };

  return (
    <section className="registration-card" aria-labelledby="registration-heading">
      <div className="registration-body">
        <div className="registration-header">
          <Image src={registration.attendeeAvatarUrl} alt="" width={44} height={44} className="event-avatar" />
          <p className="countdown tabular-nums">Starting in <strong>{startsInLabel}</strong></p>
        </div>
        {registration.status === 'going' ? (
          <>
            <h2 id="registration-heading">You&apos;re In</h2>
            <p className="muted registration-copy">
              {afterEmail === undefined
                ? confirmationMessage
                : <>{beforeEmail}<strong>{attendeeEmail}</strong>{afterEmail}</>}
            </p>
            <div className="registration-actions">
              <div className="ticket-actions">
                <a className={`${buttonVariants({ variant: 'secondary' })} action-control`} href="/api/calendar" download>
                  <CalendarPlus size={17} aria-hidden /> Add to Calendar
                </a>
                {ticket.status === 'valid' && (
                  <>
                    <TicketDialog ticket={pass} />
                    <TicketDialog ticket={pass} wallet />
                  </>
                )}
              </div>
              <InviteDialog />
            </div>
            <p className="muted registration-cancellation">
              No longer able to attend? Notify the host by <CancelDialog />.
            </p>
          </>
        ) : (
          <>
            <h2 id="registration-heading">Registration Canceled</h2>
            <p className="muted registration-copy">Your ticket is inactive. Register again to attend the event.</p>
            <RestoreButton />
          </>
        )}
      </div>
      <div className="registration-footer">
        <ReminderDialog title={readiness.title} summary={readiness.summary} channel={readiness.reminderChannel} />
      </div>
    </section>
  );
}
