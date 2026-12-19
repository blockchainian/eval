import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { AppleWallet, CancelRegistration, InviteFriend, RestoreRegistration } from './registration-actions';
import { ReminderSettings } from './reminder-settings';
import { TicketPass } from './ticket-pass';
import styles from './registration.module.css';

export function Registration({
  slug,
  registration,
  ticket,
  startsInLabel,
}: {
  slug: string;
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}) {
  const { attendeeAvatarUrl, attendeeEmail, confirmationMessage, readiness, status } = registration;
  const emailIndex = attendeeEmail ? confirmationMessage.indexOf(attendeeEmail) : -1;
  const going = status === 'going';

  return (
    <section aria-labelledby="registration-heading" className={styles.card}>
      <div className={styles.body}>
        <div className={styles.cardHeader}>
          <Image src={attendeeAvatarUrl} alt="" width={42} height={42} className={styles.avatar} />
          <span className={styles.countdown}>Starting in <strong>{startsInLabel}</strong></span>
        </div>
        <h2 id="registration-heading" className={styles.heading} aria-live="polite">
          {going ? "You're In" : 'Registration Canceled'}
        </h2>
        {going ? (
          <>
            <p className={styles.statusCopy}>
              {emailIndex >= 0 ? (
                <>
                  {confirmationMessage.slice(0, emailIndex)}
                  <strong>{attendeeEmail}</strong>
                  {confirmationMessage.slice(emailIndex + attendeeEmail.length)}
                </>
              ) : confirmationMessage}
            </p>
            <div className={styles.actions}>
              <div className={styles.ticketActions}>
                <a
                  href="/api/calendar"
                  download
                  className={buttonVariants({ variant: 'secondary', className: styles.tap })}
                >
                  <CalendarPlus size={17} aria-hidden="true" />
                  Add to Calendar
                </a>
                {ticket.status === 'valid' && (
                  <TicketPass
                    eventTitle={ticket.eventTitle}
                    attendeeName={ticket.attendeeName}
                    attendeeEmail={ticket.attendeeEmail}
                    qrCodeImageUrl={ticket.qrCodeImageUrl}
                  />
                )}
                <AppleWallet />
              </div>
              <InviteFriend slug={slug} />
            </div>
            <p className={styles.cancellation}>
              No longer able to attend? Notify the host by <CancelRegistration slug={slug} />.
            </p>
          </>
        ) : (
          <>
            <p className={styles.statusCopy}>Your registration is canceled and your ticket is no longer valid.</p>
            <RestoreRegistration slug={slug} />
          </>
        )}
      </div>
      <ReminderSettings
        slug={slug}
        title={readiness.title}
        summary={readiness.summary}
        reminderChannel={readiness.reminderChannel}
      />
    </section>
  );
}
