import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { MessageDialog } from '@/features/event/message-dialog';
import { CancelRegistration, RestoreRegistration } from '@/features/event/registration-controls';
import { ReminderDialog } from '@/features/event/reminder-dialog';
import { TicketDialog } from '@/features/event/ticket-dialog';
import type { EventDetail, EventTicket } from '@/types/event';

export function RegistrationCard({ event, ticket }: { event: EventDetail; ticket: EventTicket }) {
  const { registration, schedule, slug } = event;
  const isGoing = registration.status === 'going';
  const [beforeEmail, afterEmail] = registration.confirmationMessage.split(registration.attendeeEmail);

  return (
    <section className="registration-card" aria-labelledby="registration-title">
      <div className="registration-top">
        <Image className="avatar" src={registration.attendeeAvatarUrl} alt="" width={40} height={40} />
        <span className="countdown">Starting in <strong>{schedule.startsInLabel}</strong></span>
      </div>
      <h2 id="registration-title">{isGoing ? 'You’re In' : 'Registration Cancelled'}</h2>
      {isGoing ? (
        <>
          <p className="confirmation-copy">
            {beforeEmail}
            {afterEmail !== undefined && <><strong>{registration.attendeeEmail}</strong>{afterEmail}</>}
          </p>
          <div className="registration-actions">
            <a
              className={buttonVariants({ variant: 'secondary', className: 'event-control' })}
              href="/api/calendar"
              download
            >
              <CalendarPlus aria-hidden /> Add to Calendar
            </a>
            {ticket.status === 'valid' && (
              <TicketDialog
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
              />
            )}
            <button className="event-control icon-control wallet-control" type="button" disabled aria-label="Apple Wallet pass unavailable">
              <Image src="/images/apple-wallet.svg" alt="" width={15} height={13} />
            </button>
            <MessageDialog slug={slug} kind="invite" />
          </div>
          <p className="cancel-copy">
            No longer able to attend? Notify the host by <CancelRegistration slug={slug} />.
          </p>
          <ReminderDialog slug={slug} readiness={registration.readiness} />
        </>
      ) : (
        <div className="registration-actions"><RestoreRegistration slug={slug} /></div>
      )}
    </section>
  );
}
