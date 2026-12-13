import { CalendarPlus, Clock3 } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { MessageDialog } from './message-dialog';
import { Modal } from './modal';
import { CancelRegistration, RestoreRegistration } from './registration-controls';
import { ReminderDialog } from './reminder-dialog';
import { TicketPass } from './ticket-pass';

export function RegistrationCard({ registration, startsIn, ticket }: {
  registration: EventRegistration;
  startsIn: string;
  ticket: EventTicket;
}) {
  const going = registration.status === 'going';
  const emailAt = registration.confirmationMessage.indexOf(registration.attendeeEmail);

  return (
    <section className="registration-card" aria-labelledby="registration-title">
      <div className="registration-body">
        <div className="registration-top">
          <Image className="avatar registration-avatar" src={registration.attendeeAvatarUrl} alt="" width={44} height={44} />
          <span className="countdown">
            <Clock3 size={15} aria-hidden="true" /> Starting in <strong>{startsIn}</strong>
          </span>
        </div>
        <div className="registration-copy">
          <h2 id="registration-title">{going ? "You're In" : 'Registration Canceled'}</h2>
          <p>
            {going ? emailAt < 0 ? registration.confirmationMessage : (
              <>
                {registration.confirmationMessage.slice(0, emailAt)}
                <strong>{registration.attendeeEmail}</strong>
                {registration.confirmationMessage.slice(emailAt + registration.attendeeEmail.length)}
              </>
            ) : 'Your ticket is inactive. Register again if you can make it.'}
          </p>
        </div>
        {going ? (
          <>
            <div className="registration-actions">
              <div className="ticket-actions">
                <a className={`${buttonVariants()} event-button primary-button calendar-button`} href="/api/calendar" download>
                  <CalendarPlus size={17} aria-hidden="true" /> Add to Calendar
                </a>
                {ticket.status === 'valid' && <TicketPass {...ticket} />}
                <Modal
                  title="Apple Wallet"
                  description="An Apple Wallet pass isn’t available for this event. Use the Ticket QR Code to check in."
                  trigger={
                    <button type="button" className="icon-control ticket-action" aria-label="Apple Wallet" title="Apple Wallet">
                      <Image src="/images/apple-wallet.svg" alt="" width={22} height={19} />
                    </button>
                  }
                />
              </div>
              <MessageDialog kind="invite" />
            </div>
            <div className="cancellation">
              No longer able to attend? Notify the host by <CancelRegistration />.
            </div>
          </>
        ) : <RestoreRegistration />}
      </div>
      <ReminderDialog readiness={{ title: registration.readiness.title, summary: registration.readiness.summary, reminderChannel: registration.readiness.reminderChannel }} />
    </section>
  );
}
