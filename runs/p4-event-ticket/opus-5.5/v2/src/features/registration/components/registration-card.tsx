import { CalendarPlus, Share } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { buttonVariants } from '@/components/ui/button';
import { inviteFriend } from '@/features/registration/actions';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import { TicketPassDialog } from '@/features/registration/components/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

interface RegistrationCardProps {
  registration: Pick<
    EventRegistration,
    'status' | 'attendeeName' | 'attendeeEmail' | 'attendeeAvatarUrl' | 'confirmationMessage' | 'readiness'
  >;
  ticket: Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;
  startsInLabel: string;
  calendarHref: string;
}

const iconButtonClassName = buttonVariants({
  variant: 'secondary',
  size: 'icon',
  className: 'bg-control text-fg hover:bg-control/70 max-md:size-11',
});

export function RegistrationCard({ registration, ticket, startsInLabel, calendarHref }: RegistrationCardProps) {
  const { readiness } = registration;

  return (
    <section
      aria-label="Registration"
      className="overflow-hidden rounded-2xl border border-line bg-card"
    >
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full object-cover ring-1 ring-line"
          />
          <p className="rounded-full bg-[color-mix(in_srgb,var(--accent-countdown)_10%,var(--surface-elevated))] px-3 py-1 text-sm text-fg-secondary">
            Starting in{' '}
            <span className="font-semibold text-countdown-text tabular-nums">{startsInLabel}</span>
          </p>
        </div>

        {registration.status === 'going' ? (
          <>
            <div className="flex flex-col gap-1">
              <h2 className="text-2xl font-bold tracking-tight text-fg">You&apos;re In</h2>
              <p className="text-sm text-fg-secondary">
                <EmphasizedEmail
                  message={registration.confirmationMessage}
                  email={registration.attendeeEmail}
                />
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <a
                  href={calendarHref}
                  download
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'bg-control text-fg hover:bg-control/70 max-md:h-11',
                  })}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  Add to Calendar
                </a>
                <TicketPassDialog {...ticket} triggerClassName={iconButtonClassName} />
              </div>
              <FormDialog
                trigger={
                  <button
                    type="button"
                    className={buttonVariants({
                      variant: 'secondary',
                      className: 'bg-control text-fg hover:bg-control/70 max-md:h-11',
                    })}
                  >
                    <Share className="size-4" aria-hidden="true" />
                    Invite a Friend
                  </button>
                }
                title="Invite a Friend"
                description="We'll email them an invitation to this event."
                submitLabel="Send Invite"
                field={{ name: 'email', label: 'Email address', kind: 'email', placeholder: 'friend@example.com' }}
                action={inviteFriend}
              />
            </div>

            <p className="text-sm text-fg-secondary">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-2xl font-bold tracking-tight text-fg">Registration Canceled</h2>
              <p className="text-sm text-fg-secondary">
                Your spot has been released and your ticket is no longer valid. Changed your mind?
                You can register again while spots are available.
              </p>
            </div>
            <RegisterAgainButton />
          </div>
        )}
      </div>

      <div className="border-t border-line">
        <ReminderDialog
          title={readiness.title}
          summary={readiness.summary}
          reminderChannel={readiness.reminderChannel}
        />
      </div>
    </section>
  );
}

function EmphasizedEmail({ message, email }: { message: string; email: string }) {
  const index = email ? message.indexOf(email) : -1;

  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <span className="font-medium text-fg">{email}</span>
      {message.slice(index + email.length)}
    </>
  );
}
