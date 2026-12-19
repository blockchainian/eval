import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/event-detail/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/components/invite-friend-dialog';
import { ReminderDialog } from '@/features/event-detail/components/reminder-dialog';
import { RestoreRegistrationButton } from '@/features/event-detail/components/restore-registration-button';
import { TicketPassDialog } from '@/features/event-detail/components/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventTitle: string;
  startsInLabel: string;
  registration: EventRegistration;
  ticket: EventTicket;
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
      className="mt-6 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="relative size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/[0.08]">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-control)] px-2.5 py-1 text-[12.5px] font-medium text-[var(--text-secondary)]">
            <span>Starting in</span>
            <span className="font-semibold text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </div>
        </div>

        {isGoing ? (
          <>
            <h2 className="mt-3 text-[20px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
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
                    buttonVariants({ variant: 'secondary' }),
                    'min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-9 md:min-h-0',
                  )}
                >
                  <CalendarPlus
                    className="size-4 text-[var(--text-secondary)]"
                    aria-hidden="true"
                  />
                  <span>Add to Calendar</span>
                </a>

                <TicketPassDialog ticket={ticket} />
              </div>

              <InviteFriendDialog
                initialInvitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog eventTitle={eventTitle} />.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-3 text-[20px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
              Registration Cancelled
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              Your registration for {eventTitle} has been cancelled. You can
              rejoin anytime before the event starts.
            </p>

            <div className="mt-4">
              <RestoreRegistrationButton />
            </div>
          </>
        )}
      </div>

      {isGoing ? (
        <div className="border-t border-[var(--border-subtle)]">
          <ReminderDialog
            title={registration.readiness.title}
            initialChannel={registration.readiness.reminderChannel}
            initialSummary={registration.readiness.summary}
          />
        </div>
      ) : null}
    </section>
  );
}
