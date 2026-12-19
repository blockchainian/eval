import { CalendarPlus, Share } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/form-dialog';
import { inviteFriend } from '@/features/registration/actions';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import type { EventRegistration } from '@/types/event';
import { cn } from '@/utils/cn';

type RegistrationCardProps = {
  registration: EventRegistration;
  startsInLabel: string;
  calendarHref: string;
  /** Ticket pass triggers rendered in the action row while registered. */
  ticketPass: ReactNode;
  className?: string;
};

export function RegistrationCard({
  registration,
  startsInLabel,
  calendarHref,
  ticketPass,
  className,
}: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className={cn('rounded-2xl border border-hairline bg-card', className)}
    >
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full object-cover ring-1 ring-hairline"
          />
          <p className="inline-flex items-center gap-1 rounded-full bg-countdown/10 px-3 py-1 text-sm text-ink-secondary">
            Starting in
            <span className="font-semibold text-countdown-strong tabular-nums">{startsInLabel}</span>
          </p>
        </div>

        {isGoing ? (
          <>
            <div className="flex flex-col gap-1">
              <h2 id="registration-heading" className="text-2xl font-bold tracking-tight text-ink">
                You&apos;re In
              </h2>
              <p className="text-sm text-ink-secondary">
                <EmphasizedEmail
                  message={registration.confirmationMessage}
                  email={registration.attendeeEmail}
                />
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 max-md:gap-3">
              <div className="flex flex-wrap items-center gap-2 max-md:gap-3">
                <a
                  href={calendarHref}
                  download
                  className={cn(buttonVariants({ variant: 'secondary' }), 'max-md:h-11')}
                >
                  <CalendarPlus aria-hidden className="size-4" />
                  Add to Calendar
                </a>
                {ticketPass}
              </div>
              <FormDialog
                trigger={
                  <>
                    <Share aria-hidden className="size-4" />
                    Invite a Friend
                  </>
                }
                triggerClassName={cn(buttonVariants({ variant: 'secondary' }), 'ml-auto max-md:h-11')}
                title="Invite a Friend"
                description="We'll email them a link to this event."
                field={{ name: 'email', label: 'Email', kind: 'email', placeholder: 'friend@example.com' }}
                submitLabel="Send Invite"
                action={inviteFriend}
              >
                {registration.invitedEmails.length > 0 ? (
                  <div className="mt-4 border-t border-hairline pt-3">
                    <h3 id="invited-heading" className="text-xs font-medium text-ink-secondary">
                      Invited
                    </h3>
                    <ul aria-labelledby="invited-heading" className="mt-1 flex flex-col gap-0.5 text-sm text-ink">
                      {registration.invitedEmails.map((email) => (
                        <li key={email} className="truncate">
                          {email}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </FormDialog>
            </div>

            <p className="text-sm text-ink-secondary">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h2 id="registration-heading" className="text-2xl font-bold tracking-tight text-ink">
                Registration Canceled
              </h2>
              <p className="text-sm text-ink-secondary">
                You are no longer registered and your ticket is no longer valid. Changed your
                mind? You can register again while spots are open.
              </p>
            </div>
            <RegisterAgainButton />
          </>
        )}
      </div>

      <div className="border-t border-hairline">
        <ReminderDialog readiness={registration.readiness} />
      </div>
    </section>
  );
}

function EmphasizedEmail({ message, email }: { message: string; email: string }) {
  const index = message.indexOf(email);
  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <span className="font-medium text-ink">{email}</span>
      {message.slice(index + email.length)}
    </>
  );
}
