import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { FormDialog } from '@/features/event-detail/components/form-dialog';
import { ReadinessDialog, RegistrationChange } from '@/features/event-detail/components/registration-controls';
import type { EventRegistration } from '@/types/event';
import { cn } from '@/utils/cn';

export function Registration({ registration, countdown, children }: {
  registration: EventRegistration;
  countdown: string;
  children: ReactNode;
}) {
  const going = registration.status === 'going';
  const email = registration.attendeeEmail;
  const emailPosition = registration.confirmationMessage.indexOf(email);

  return (
    <section className="registration" aria-labelledby="registration-title">
      <div className="registration-body">
        <div className="registration-top">
          <Image className="avatar" src={registration.attendeeAvatarUrl} width={42} height={42} alt={registration.attendeeName} />
          {going && <span className="countdown">Starting in <strong>{countdown}</strong></span>}
        </div>
        <h2 id="registration-title">{going ? "You're In" : 'Registration Canceled'}</h2>
        {going ? (
          <>
            <p className="confirmation">
              {emailPosition < 0 ? registration.confirmationMessage : (
                <>{registration.confirmationMessage.slice(0, emailPosition)}<strong>{email}</strong>{registration.confirmationMessage.slice(emailPosition + email.length)}</>
              )}
            </p>
            <div className="registration-actions">
              <div className="ticket-actions">
                <a className={cn(buttonVariants({ variant: 'default' }), 'calendar-link')} href="/api/calendar" download>
                  <CalendarPlus size={16} /> Add to Calendar
                </a>
                {children}
              </div>
              <FormDialog kind="invite" invitedEmails={registration.invitedEmails} />
            </div>
            <p className="cancellation">No longer able to attend? Notify the host by <RegistrationChange /></p>
          </>
        ) : (
          <>
            <p className="confirmation">Your spot has been released and your ticket is canceled.</p>
            <div className="registration-actions"><RegistrationChange restore /></div>
          </>
        )}
      </div>
      {going && <ReadinessDialog readiness={registration.readiness} />}
    </section>
  );
}
