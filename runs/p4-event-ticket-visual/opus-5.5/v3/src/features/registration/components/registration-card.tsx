import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import { TicketDialog } from '@/features/registration/components/ticket-dialog';
import { inviteFriend } from '@/features/registration/registration-actions';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventTitle: string;
  startsInLabel: string;
  registration: EventRegistration;
  ticket: EventTicket;
  calendarHref: string;
}

const actionClassName = cn(
  buttonVariants({ variant: 'secondary' }),
  'tap-target h-[30px] rounded-lg bg-[#efeef1] px-2.5 text-sm text-[#3e4248] hover:bg-[#e7e6ea] [&_svg]:text-ink-secondary',
);

const iconActionClassName = cn(actionClassName, 'w-[30px] px-0');

/** Highlights the attendee email inside the API-provided confirmation sentence. */
function renderConfirmation(message: string, email: string) {
  const index = message.indexOf(email);
  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <strong className="font-medium text-[#3a3e43]">{email}</strong>
      {message.slice(index + email.length)}
    </>
  );
}

export function RegistrationCard({ eventTitle, startsInLabel, registration, ticket, calendarHref }: RegistrationCardProps) {
  const isCancelled = registration.status === 'cancelled';

  return (
    <section
      aria-labelledby="registration-heading"
      className={cn(
        'rounded-xl border border-subtle bg-card px-4 pt-4 shadow-[0_1px_3px_rgba(19,21,23,0.04)] md:px-[18px] md:pt-5',
        isCancelled ? 'pb-5' : 'pb-2',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className={cn('size-10 rounded-full', isCancelled && 'opacity-60 grayscale')}
        />
        <p className="rounded-full bg-[#eff1f3] px-2.5 py-0.5 text-[13px] leading-5 text-ink-secondary">
          Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
        </p>
      </div>

      {isCancelled ? (
        <div className="mt-3 flex flex-col gap-4">
          <div>
            <h2 id="registration-heading" className="text-[22px] font-bold tracking-[-0.01em] text-ink">
              Registration Cancelled
            </h2>
            <p className="mt-1 text-[15px] leading-6 text-ink-secondary">
              You are no longer registered for {eventTitle}. Changed your mind?
            </p>
          </div>
          <RegisterAgainButton />
        </div>
      ) : (
        <>
          <h2 id="registration-heading" className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-ink">
            You&apos;re In
          </h2>
          <p className="mt-0.5 text-[15px] leading-6 text-ink-secondary">
            {renderConfirmation(registration.confirmationMessage, registration.attendeeEmail)}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href={calendarHref} download className={actionClassName}>
              <CalendarPlus className="size-4" aria-hidden />
              Add to Calendar
            </a>
            <TicketDialog
              eventTitle={ticket.eventTitle}
              attendeeName={ticket.attendeeName}
              attendeeEmail={ticket.attendeeEmail}
              qrCodeImageUrl={ticket.qrCodeImageUrl}
              checkInCode={ticket.checkInCode}
              triggerClassName={iconActionClassName}
            />
            <FormDialog
              trigger={
                <>
                  <Forward className="size-4" aria-hidden />
                  Invite a Friend
                </>
              }
              triggerClassName={cn(actionClassName, 'sm:ml-auto')}
              title="Invite a Friend"
              description={`Send an invitation to ${eventTitle}.`}
              field={{ name: 'email', label: 'Email', kind: 'email', placeholder: 'friend@example.com' }}
              submitLabel="Send Invite"
              action={inviteFriend}
            >
              {registration.invitedEmails.length > 0 && (
                <div className="text-sm text-ink-secondary">
                  <p className="font-medium text-ink">Already invited</p>
                  <ul aria-label="Invited friends" className="mt-1 flex flex-col gap-0.5">
                    {registration.invitedEmails.map((email) => (
                      <li key={email} className="truncate">
                        {email}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </FormDialog>
          </div>

          <p className="mt-3 text-sm leading-6 text-ink-secondary">
            No longer able to attend? Notify the host by <CancelRegistrationDialog eventTitle={eventTitle} />.
          </p>

          <div className="mt-3.5 border-t border-subtle pt-2">
            <ReminderDialog readiness={registration.readiness} />
          </div>
        </>
      )}
    </section>
  );
}
