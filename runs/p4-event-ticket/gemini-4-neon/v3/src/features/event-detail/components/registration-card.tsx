import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { AppleWalletButton } from '@/features/event-detail/components/apple-wallet-button';
import { CancelRegistrationDialog } from '@/features/event-detail/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/components/invite-friend-dialog';
import { ReminderDialog } from '@/features/event-detail/components/reminder-dialog';
import { RestoreRegistrationButton } from '@/features/event-detail/components/restore-registration-button';
import { TicketPassDialog } from '@/features/event-detail/components/ticket-pass-dialog';
import type { EventDetail, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventTitle: string;
  startsInLabel: string;
  registration: EventDetail['registration'];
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
  eventTitle,
  startsInLabel,
  registration,
  ticket,
}: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-label="Registration status"
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
    >
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="relative size-11 shrink-0 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={44}
              height={44}
              className="size-full object-cover"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Starting in</span>
            <span className="font-semibold tabular-nums text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </div>
        </div>

        {isGoing ? (
          <>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]">
              You&apos;re In
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
              {renderConfirmationMessage(
                registration.confirmationMessage,
                registration.attendeeEmail,
              )}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={cn(
                    buttonVariants({ variant: 'secondary' }),
                    'min-h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-control)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-neutral-200/80 md:min-h-9',
                  )}
                >
                  <CalendarPlus className="size-3.5" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <TicketPassDialog ticket={ticket} />

                <AppleWalletButton
                  eventTitle={eventTitle}
                  checkInCode={ticket.checkInCode}
                />
              </div>

              <InviteFriendDialog
                eventTitle={eventTitle}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog eventTitle={eventTitle} />.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Registration Canceled
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
              Your registration has been canceled and the host has been notified.
              If your plans change, you can register again below.
            </p>
            <RestoreRegistrationButton />
          </>
        )}
      </div>

      <div className="border-t border-[var(--border-subtle)]">
        <ReminderDialog readiness={registration.readiness} />
      </div>
    </section>
  );
}
