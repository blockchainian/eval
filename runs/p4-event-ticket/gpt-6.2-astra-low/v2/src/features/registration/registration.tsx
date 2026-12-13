import Image from 'next/image';
import { CalendarPlus, Check, Clock3 } from 'lucide-react';
import type { EventDetail, EventRegistration, EventTicket, RegistrationReadiness } from '@/types/event';
import { ManageRegistration, InviteFriend } from './manage-registration';
import { ReminderSettings } from './reminder-settings';
import { TicketPass } from './ticket-pass';
import styles from './registration.module.css';

type RegistrationProps = {
  registration: EventRegistration;
  schedule: EventDetail['schedule'];
  readiness?: RegistrationReadiness;
  ticket: EventTicket;
};

export function Registration({ registration, schedule, ticket, readiness = registration.readiness }: RegistrationProps) {
  const going = registration.status === 'going';
  const [beforeEmail, afterEmail] = registration.confirmationMessage.split(registration.attendeeEmail);

  return (
    <section className={styles.card} aria-labelledby="registration-heading">
      <div className={styles.body}>
        <div className={styles.top}>
          <div className={styles.portrait}>
            <Image src={registration.attendeeAvatarUrl} alt={registration.attendeeName} width={44} height={44} />
            {going && <span><Check size={10} strokeWidth={3.5} /></span>}
          </div>
          <span className={styles.countdown}><Clock3 size={13} /> Starting in <strong>{schedule.startsInLabel}</strong></span>
        </div>
        <h2 id="registration-heading" className={styles.heading}>{going ? "You're In" : 'Registration Canceled'}</h2>
        <p className={styles.confirmation}>{going ? <>{beforeEmail}{afterEmail !== undefined && <><strong>{registration.attendeeEmail}</strong>{afterEmail}</>}</> : 'Your registration has been canceled.'}</p>
        {going && (
          <div className={styles.actions}>
            <a className={styles.primary} href="/api/calendar" download><CalendarPlus size={16} /> Add to Calendar</a>
            <TicketPass eventTitle={ticket.eventTitle} attendeeName={ticket.attendeeName} attendeeEmail={ticket.attendeeEmail} qrCodeImageUrl={ticket.qrCodeImageUrl} />
            <InviteFriend />
          </div>
        )}
        <ManageRegistration going={going} />
      </div>
      <ReminderSettings readiness={readiness} />
    </section>
  );
}
