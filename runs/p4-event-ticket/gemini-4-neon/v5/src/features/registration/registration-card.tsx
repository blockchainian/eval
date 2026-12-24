import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/invite-friend-dialog';
import { ReminderSettingsDialog } from '@/features/registration/reminder-settings-dialog';
import { RestoreRegistrationButton } from '@/features/registration/restore-registration-button';
import { TicketPassModal } from '@/features/registration/ticket-pass-modal';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  slug: string;
  eventTitle: string;
  scheduleStartsInLabel: string;
  registration: EventRegistration;
  ticket: EventTicket;
}

function renderConfirmationMessage(message: string, attendeeEmail: string) {
  if (!attendeeEmail || !message.includes(attendeeEmail)) {
    return message;
  }

  const emailStartIndex = message.indexOf(attendeeEmail);
  const prefix = message.slice(0, emailStartIndex);
  const suffix = message.slice(emailStartIndex + attendeeEmail.length);

  return (
    <>
      {prefix}
      <span className="font-medium text-[var(--text-primary)]">
        {attendeeEmail}
      </span>
      {suffix}
    </>
  );
}

export function RegistrationCard({
  slug,
  eventTitle,
  scheduleStartsInLabel,
  registration,
  ticket,
}: RegistrationCardProps) {
  return (
    <section
      aria-label="Registration status"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
    >
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={42}
            height={42}
            className="size-[42px] rounded-full object-cover ring-1 ring-black/5"
          />

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] ring-1 ring-[var(--border-subtle)]">
            <span>Starting in</span>
            <span className="font-semibold text-[var(--accent-countdown)] tabular-nums">
              {scheduleStartsInLabel}
            </span>
          </div>
        </div>

        {registration.status === 'going' ? (
          <>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]">
              You&apos;re In
            </h2>

            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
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
                    'min-h-11 md:min-h-9',
                  )}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <TicketPassModal ticket={ticket} />

                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label="Apple Wallet"
                  className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/apple-wallet.svg"
                    alt=""
                    width={20}
                    height={20}
                    className="size-5"
                  />
                </Button>
              </div>

              <InviteFriendDialog
                slug={slug}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-sm text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog slug={slug} eventTitle={eventTitle} />.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Registration Canceled
            </h2>

            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              Your registration for {eventTitle} has been canceled. You can
              reclaim your spot below if your plans change.
            </p>

            <div className="mt-4">
              <RestoreRegistrationButton slug={slug} />
            </div>
          </>
        )}
      </div>

      <div className="border-t border-[var(--border-subtle)]">
        <ReminderSettingsDialog
          slug={slug}
          readiness={registration.readiness}
        />
      </div>
    </section>
  );
}
