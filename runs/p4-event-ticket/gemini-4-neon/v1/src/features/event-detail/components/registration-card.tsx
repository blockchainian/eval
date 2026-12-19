import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { AppleWalletButton } from '@/features/event-detail/components/apple-wallet-button';
import { CancelRegistrationDialog } from '@/features/event-detail/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/components/invite-friend-dialog';
import { ReminderPreferenceDialog } from '@/features/event-detail/components/reminder-preference-dialog';
import { RestoreRegistrationButton } from '@/features/event-detail/components/restore-registration-button';
import { TicketQrModal } from '@/features/event-detail/components/ticket-qr-modal';
import type { EventDetail, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  event: EventDetail;
  ticket: EventTicket;
}

function renderConfirmationMessage(message: string, email: string) {
  if (!email || !message.includes(email)) {
    return message;
  }

  const [before, ...rest] = message.split(email);
  const after = rest.join(email);

  return (
    <>
      {before}
      <strong className="font-medium text-[var(--text-primary)]">
        {email}
      </strong>
      {after}
    </>
  );
}

export function RegistrationCard({ event, ticket }: RegistrationCardProps) {
  const { registration, schedule } = event;
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-status-heading"
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
    >
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
            <span className="font-semibold text-[var(--accent-countdown)] tabular-nums">
              {schedule.startsInLabel}
            </span>
          </div>
        </div>

        {isGoing ? (
          <>
            <h2
              id="registration-status-heading"
              className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]"
            >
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
                  href={`/api/calendar?slug=${encodeURIComponent(event.slug)}`}
                  download={`${event.slug}.ics`}
                  className={cn(
                    buttonVariants({ variant: 'secondary' }),
                    'min-h-11 rounded-xl bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-neutral-200 md:min-h-0 md:h-9 md:rounded-lg md:px-3 md:text-[13px]',
                  )}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  Add to Calendar
                </a>

                <TicketQrModal ticket={ticket} />

                <AppleWalletButton
                  eventTitle={event.title}
                  checkInCode={ticket.checkInCode}
                />
              </div>

              <InviteFriendDialog
                eventSlug={event.slug}
                eventTitle={event.title}
                invitedEmails={registration.invitedEmails}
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
          </>
        ) : (
          <>
            <h2
              id="registration-status-heading"
              className="mt-4 text-xl font-bold tracking-tight text-[var(--text-primary)]"
            >
              Registration Canceled
            </h2>

            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              Your registration for {event.title} has been canceled and your
              spot has been released.
            </p>

            <RestoreRegistrationButton eventSlug={event.slug} />
          </>
        )}
      </div>

      <div className="border-t border-[var(--border-subtle)]">
        <ReminderPreferenceDialog
          eventSlug={event.slug}
          readiness={registration.readiness}
        />
      </div>
    </section>
  );
}
