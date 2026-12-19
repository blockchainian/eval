import Image from 'next/image';
import type { EventRegistration, EventTicket } from '@/types/event';
import { RegistrationActions } from './registration-controls';
import { CancelRegistration, RestoreRegistration } from './registration-status-actions';
import { ReminderDialog } from './reminder-dialog';

export function RegistrationCard({ registration, slug, startsIn, ticket }: {
  registration: EventRegistration;
  slug: string;
  startsIn: string;
  ticket: EventTicket;
}) {
  const { attendeeAvatarUrl, attendeeEmail, confirmationMessage, readiness, status } = registration;
  const emailIndex = attendeeEmail ? confirmationMessage.indexOf(attendeeEmail) : -1;

  return (
    <section className="registration-card" aria-labelledby="registration-title">
      <div className="registration-top">
        <Image src={attendeeAvatarUrl} alt="" width={44} height={44} className="avatar" />
        <p className="countdown">Starting in <strong>{startsIn}</strong></p>
      </div>
      {status === 'going' ? (
        <>
          <h2 id="registration-title">You&apos;re In</h2>
          <p className="registration-copy">
            {emailIndex >= 0 ? (
              <>{confirmationMessage.slice(0, emailIndex)}<strong>{attendeeEmail}</strong>{confirmationMessage.slice(emailIndex + attendeeEmail.length)}</>
            ) : confirmationMessage}
          </p>
          <RegistrationActions slug={slug} ticket={ticket.status === 'valid' ? {
            eventTitle: ticket.eventTitle, attendeeName: ticket.attendeeName,
            attendeeEmail: ticket.attendeeEmail, qrCodeImageUrl: ticket.qrCodeImageUrl,
          } : null} />
          <p className="cancellation-copy">No longer able to attend? Notify the host by <CancelRegistration slug={slug} />.</p>
        </>
      ) : (
        <>
          <h2 id="registration-title">Registration Canceled</h2>
          <p className="registration-copy">Your spot has been released. You can register again to attend.</p>
          <RestoreRegistration slug={slug} />
        </>
      )}
      <div className="registration-footer">
        <ReminderDialog slug={slug} title={readiness.title} summary={readiness.summary} channel={readiness.reminderChannel} />
      </div>
    </section>
  );
}
