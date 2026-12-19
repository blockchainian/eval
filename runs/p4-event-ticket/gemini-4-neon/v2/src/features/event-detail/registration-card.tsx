import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { AppleWalletDialog } from '@/features/event-detail/apple-wallet-dialog';
import { CancelRegistrationDialog } from '@/features/event-detail/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/invite-friend-dialog';
import { ReminderPreferenceDialog } from '@/features/event-detail/reminder-preference-dialog';
import { RestoreRegistrationButton } from '@/features/event-detail/restore-registration-button';
import { TicketQrDialog } from '@/features/event-detail/ticket-qr-dialog';
import type { EventDetail, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  event: EventDetail;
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
      <strong className="font-medium text-[var(--text-primary)]">{email}</strong>
      {after}
    </>
  );
}

export function RegistrationCard({ event, ticket }: RegistrationCardProps) {
  const { registration, schedule } = event;
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-label="Registration status"
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
    >
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={42}
            height={42}
            className="size-[42px] shrink-0 rounded-full border border-[var(--border-subtle)] object-cover"
          />

          <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Starting in</span>
            <span className="font-semibold tabular-nums text-[var(--accent-countdown)]">
              {schedule.startsInLabel}
            </span>
          </div>
        </div>

        {isGoing ? (
          <div className="mt-4">
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              You&apos;re In
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {renderConfirmationMessage(
                registration.confirmationMessage,
                registration.attendeeEmail,
              )}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'default' }),
                    'min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-neutral-200/90 md:min-h-9',
                  )}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <TicketQrDialog ticket={ticket} />

                <AppleWalletDialog
                  eventTitle={ticket.eventTitle}
                  checkInCode={ticket.checkInCode}
                />
              </div>

              <InviteFriendDialog
                eventSlug={event.slug}
                eventTitle={event.title}
                initialInvitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog
                eventSlug={event.slug}
                eventTitle={event.title}
              />
              .
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Registration Canceled
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Your registration for {event.title} has been canceled and the
                host has been notified. You can restore your spot anytime below.
              </p>
            </div>

            <RestoreRegistrationButton eventSlug={event.slug} />
          </div>
        )}
      </div>

      <ReminderPreferenceDialog
        eventSlug={event.slug}
        readiness={registration.readiness}
      />
    </section>
  );
}
