import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/event-detail/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/invite-friend-dialog';
import { ReminderDialog } from '@/features/event-detail/reminder-dialog';
import { RestoreRegistrationButton } from '@/features/event-detail/restore-registration-button';
import { TicketPassDialog } from '@/features/event-detail/ticket-pass-dialog';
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
      aria-label="Registration status"
      className="mt-6 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] shadow-[0_1px_3px_rgba(19,21,23,0.04)]"
    >
      {isCancelled ? (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="relative size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
              <Image
                src={registration.attendeeAvatarUrl}
                alt={registration.attendeeName}
                width={40}
                height={40}
                className="size-full object-cover opacity-75"
              />
            </div>

            <span className="inline-flex items-center rounded-lg bg-neutral-100 px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              Cancelled
            </span>
          </div>

          <h2 className="mt-3 text-[20px] leading-snug font-bold tracking-[-0.015em] text-[var(--text-primary)]">
            Registration Cancelled
          </h2>

          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)]">
            You are no longer registered for {eventTitle}. Changed your mind?
          </p>

          <div className="mt-4">
            <RestoreRegistrationButton eventSlug={eventSlug} />
          </div>
        </div>
      ) : (
        <>
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="relative size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
                <Image
                  src={registration.attendeeAvatarUrl}
                  alt={registration.attendeeName}
                  width={40}
                  height={40}
                  className="size-full object-cover"
                />
              </div>

              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-control)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                <span>Starting in</span>
                <span className="font-semibold text-[var(--accent-countdown)]">
                  {startsInLabel}
                </span>
              </span>
            </div>

            <h2 className="mt-3 text-[20px] leading-snug font-bold tracking-[-0.015em] text-[var(--text-primary)]">
              You&apos;re In
            </h2>

            <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {registration.confirmationMessage}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'sm' }),
                    'h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-9',
                  )}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <TicketPassDialog ticket={ticket} />
              </div>

              <InviteFriendDialog
                eventSlug={eventSlug}
                eventTitle={eventTitle}
                initialInvitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog
                eventSlug={eventSlug}
                eventTitle={eventTitle}
              />
              .
            </p>
          </div>

          <ReminderDialog
            eventSlug={eventSlug}
            readiness={registration.readiness}
          />
        </>
      )}
    </section>
  );
}
