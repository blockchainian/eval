import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { AppleWalletButton } from '@/features/registration/apple-wallet-button';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/invite-friend-dialog';
import { ReminderPreferenceDialog } from '@/features/registration/reminder-preference-dialog';
import { RestoreRegistrationButton } from '@/features/registration/restore-registration-button';
import { TicketQrModal } from '@/features/registration/ticket-qr-modal';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventSlug: string;
  eventTitle: string;
  startsInLabel: string;
  registration: EventRegistration;
  ticket: EventTicket;
}

function renderConfirmationMessage(message: string, email: string) {
  const emailIndex = message.indexOf(email);

  if (emailIndex === -1) {
    return message;
  }

  const before = message.slice(0, emailIndex);
  const after = message.slice(emailIndex + email.length);

  return (
    <>
      {before}
      <span className="font-medium text-[var(--text-primary)]">{email}</span>
      {after}
    </>
  );
}

export function RegistrationCard({
  eventSlug,
  eventTitle,
  startsInLabel,
  registration,
  ticket,
}: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-status-heading"
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
    >
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={42}
            height={42}
            className="size-[42px] shrink-0 rounded-full object-cover ring-1 ring-black/10"
          />

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Starting in</span>
            <span className="font-semibold text-[var(--accent-countdown)] tabular-nums">
              {startsInLabel}
            </span>
          </div>
        </div>

        {isGoing ? (
          <>
            <div className="flex flex-col gap-1">
              <h2
                id="registration-status-heading"
                className="text-xl font-bold tracking-tight text-[var(--text-primary)]"
              >
                You&apos;re In
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {renderConfirmationMessage(
                  registration.confirmationMessage,
                  registration.attendeeEmail,
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/calendar?slug=${encodeURIComponent(eventSlug)}`}
                  download={`${eventSlug}.ics`}
                  className={cn(
                    buttonVariants({ variant: 'secondary' }),
                    'min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-neutral-200/90 md:min-h-9 md:h-9 md:px-3 md:text-[13px]',
                  )}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <TicketQrModal ticket={ticket} />

                <AppleWalletButton
                  eventTitle={eventTitle}
                  checkInCode={ticket.checkInCode}
                />
              </div>

              <InviteFriendDialog
                eventSlug={eventSlug}
                eventTitle={eventTitle}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog
                eventSlug={eventSlug}
                eventTitle={eventTitle}
              />
              .
            </p>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2
                id="registration-status-heading"
                className="text-xl font-bold tracking-tight text-[var(--text-primary)]"
              >
                Registration Canceled
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                You are no longer registered for {eventTitle}. Changed your mind?
                You can restore your spot anytime.
              </p>
            </div>

            <RestoreRegistrationButton eventSlug={eventSlug} />
          </div>
        )}
      </div>

      <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60">
        <ReminderPreferenceDialog
          eventSlug={eventSlug}
          readiness={registration.readiness}
        />
      </div>
    </section>
  );
}
