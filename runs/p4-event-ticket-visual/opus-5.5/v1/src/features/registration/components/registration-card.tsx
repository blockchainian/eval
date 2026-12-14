import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { inviteFriendAction } from '@/features/registration/actions/registration-actions';
import { cardButtonClassName } from '@/features/registration/card-controls';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { ReadinessReminder } from '@/features/registration/components/readiness-reminder';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { TicketPassDialog } from '@/features/registration/components/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventSlug: string;
  eventTitle: string;
  startsInLabel: string;
  registration: EventRegistration;
  ticket: EventTicket;
}

export function RegistrationCard({
  eventSlug,
  eventTitle,
  startsInLabel,
  registration,
  ticket,
}: RegistrationCardProps) {
  const isCancelled = registration.status === 'cancelled';

  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-xl border border-hairline bg-card p-4 shadow-[0_1px_6px_rgba(19,21,23,0.04)] sm:px-[18px] sm:pt-[18px] sm:pb-3"
    >
      <div className="flex items-start justify-between gap-3">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className={cn('size-10 rounded-full object-cover', isCancelled && 'opacity-60 grayscale')}
        />
        {isCancelled ? null : (
          <p className="rounded-full bg-control px-2.5 py-0.5 text-[13px] leading-5 text-ink-secondary">
            Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
          </p>
        )}
      </div>

      {isCancelled ? (
        <>
          <h2 id="registration-heading" className="mt-3 text-[20px] leading-7 font-semibold tracking-tight text-ink">
            Registration Cancelled
          </h2>
          <p className="mt-1 text-[15.5px] leading-6 text-ink-secondary">
            You are no longer on the guest list. Changed your mind? You can register again.
          </p>
          <RegisterAgainButton eventSlug={eventSlug} />
        </>
      ) : (
        <>
          <h2 id="registration-heading" className="mt-3 text-[20px] leading-7 font-semibold tracking-tight text-ink">
            You’re In
          </h2>
          <p className="mt-0.5 text-[15px] leading-6 text-ink-secondary [overflow-wrap:anywhere]">
            {emphasizeEmail(registration.confirmationMessage, registration.attendeeEmail)}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href="/api/calendar" download className={cardButtonClassName}>
              <CalendarPlus aria-hidden />
              Add to Calendar
            </a>
            <TicketPassDialog ticket={ticket} />
            <FormDialog
              trigger={
                <>
                  <Forward aria-hidden />
                  Invite a Friend
                </>
              }
              triggerClassName={cn(cardButtonClassName, 'sm:ml-auto')}
              title="Invite a Friend"
              description={`Send an invitation to ${eventTitle}.`}
              field={{ name: 'email', label: 'Email address', kind: 'email', placeholder: 'friend@example.com' }}
              submitLabel="Send Invite"
              action={inviteFriendAction.bind(null, eventSlug)}
            />
          </div>

          <p className="mt-5 text-[13.5px] leading-6 text-ink-secondary md:mt-2.5">
            No longer able to attend? Notify the host by{' '}
            <CancelRegistrationDialog eventSlug={eventSlug} eventTitle={eventTitle} />.
          </p>

          <div className="mt-5 border-t border-hairline pt-2 md:mt-3.5 md:pt-3">
            <ReadinessReminder eventSlug={eventSlug} readiness={registration.readiness} />
          </div>
        </>
      )}
    </section>
  );
}

function emphasizeEmail(message: string, email: string) {
  const index = message.indexOf(email);
  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <strong className="font-semibold text-[#3d4147]">{email}</strong>
      {message.slice(index + email.length)}
    </>
  );
}
