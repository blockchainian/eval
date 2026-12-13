import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteDialog } from '@/features/registration/components/invite-dialog';
import { ReadinessRow } from '@/features/registration/components/readiness-row';
import { RestoreRegistrationButton } from '@/features/registration/components/restore-registration-button';
import type { EventRegistration } from '@/types/event';

interface RegistrationCardProps {
  registration: EventRegistration;
  startsInLabel: string;
  calendarHref: string;
  ticketActions: ReactNode;
}

export function RegistrationCard({
  registration,
  startsInLabel,
  calendarHref,
  ticketActions,
}: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-2xl border border-hairline bg-elevated"
    >
      <div className="flex flex-col gap-4 p-4 md:p-5">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full bg-control object-cover ring-1 ring-hairline"
          />
          <p className="inline-flex h-7 items-center gap-1 rounded-full border border-hairline bg-card px-2.5 text-[13px] text-ink-secondary">
            Starting in
            <span className="font-semibold text-countdown tabular-nums">{startsInLabel}</span>
          </p>
        </div>

        {isGoing ? (
          <>
            <div>
              <h2 id="registration-heading" className="text-2xl font-bold tracking-[-0.02em] text-ink">
                You&apos;re In
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                {renderConfirmation(registration.confirmationMessage, registration.attendeeEmail)}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <a href={calendarHref} download className={buttonVariants({ variant: 'secondary' })}>
                  <CalendarPlus aria-hidden className="size-4" />
                  Add to Calendar
                </a>
                {ticketActions}
              </div>
              <InviteDialog invitedEmails={registration.invitedEmails} />
            </div>

            <p className="text-[13px] leading-relaxed text-ink-secondary">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <>
            <div>
              <h2 id="registration-heading" className="text-2xl font-bold tracking-[-0.02em] text-ink">
                Registration Canceled
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                Your spot has been released and the hosts have been notified. Your ticket is no
                longer valid. Changed your mind? You can register again.
              </p>
            </div>
            <RestoreRegistrationButton />
          </>
        )}
      </div>

      {isGoing ? (
        <div className="border-t border-hairline">
          <ReadinessRow readiness={registration.readiness} attendeeEmail={registration.attendeeEmail} />
        </div>
      ) : null}
    </section>
  );
}

function renderConfirmation(message: string, email: string) {
  const index = message.indexOf(email);
  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <span className="font-medium [overflow-wrap:anywhere] text-ink">{email}</span>
      {message.slice(index + email.length)}
    </>
  );
}
