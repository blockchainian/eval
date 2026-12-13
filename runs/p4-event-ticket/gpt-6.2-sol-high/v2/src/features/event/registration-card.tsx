import Image from 'next/image';
import { CalendarPlus, Check, Clock3 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { MessageDialog } from '@/features/event/message-dialog';
import { CancelRegistrationDialog, RestoreRegistrationButton } from '@/features/event/registration-status';
import { ReminderDialog } from '@/features/event/reminder-dialog';
import { TicketDialog } from '@/features/event/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

export function RegistrationCard({
  registration,
  countdown,
  ticket,
}: {
  registration: EventRegistration;
  countdown: string;
  ticket: EventTicket;
}) {
  const going = registration.status === 'going';
  const { attendeeEmail, confirmationMessage, readiness } = registration;
  const emailIndex = confirmationMessage.indexOf(attendeeEmail);
  const { qrCodeImageUrl, eventTitle, attendeeName, attendeeEmail: ticketEmail } = ticket;
  const pass = { qrCodeImageUrl, eventTitle, attendeeName, attendeeEmail: ticketEmail };

  return (
    <section className="registration-card" aria-labelledby="registration-heading">
      <div className="registration-body">
        <div className="registration-header">
          <div className="registration-avatar">
            <Image className="avatar" src={registration.attendeeAvatarUrl} alt="" width={44} height={44} />
            {going && <span><Check size={12} strokeWidth={3} aria-hidden="true" /></span>}
          </div>
          <div className="countdown">
            <Clock3 size={14} aria-hidden="true" />
            <span>Starting in <strong>{countdown}</strong></span>
          </div>
        </div>
        <h2 id="registration-heading">{going ? "You're In" : 'Registration Canceled'}</h2>
        {going ? (
          <>
            <p className="registration-message">
              {emailIndex < 0 || !attendeeEmail ? confirmationMessage : (
                <>
                  {confirmationMessage.slice(0, emailIndex)}
                  <strong>{attendeeEmail}</strong>
                  {confirmationMessage.slice(emailIndex + attendeeEmail.length)}
                </>
              )}
            </p>
            <div className="registration-actions">
              <div className="ticket-actions">
                <a href="/api/calendar" className={cn(buttonVariants(), 'registration-control')}>
                  <CalendarPlus size={16} aria-hidden="true" />
                  Add to Calendar
                </a>
                {ticket.status === 'valid' && (
                  <>
                    <TicketDialog ticket={pass} />
                    <TicketDialog ticket={pass} wallet />
                  </>
                )}
              </div>
              <MessageDialog kind="invite" />
            </div>
            <p className="cancellation-line">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <>
            <p className="registration-message">Your ticket has been canceled. You can register again if your plans change.</p>
            <RestoreRegistrationButton />
          </>
        )}
      </div>
      <ReminderDialog
        title={readiness.title}
        summary={readiness.summary}
        reminderChannel={readiness.reminderChannel}
      />
    </section>
  );
}
