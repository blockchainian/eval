import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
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
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-label="Registration status"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(19,21,23,0.04)]"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full object-cover ring-1 ring-black/[0.08]"
          />

          <div className="inline-flex items-center rounded-full bg-[var(--surface-control)]/80 px-3 py-1 text-[12.5px] font-medium">
            <span className="text-[var(--text-secondary)]">Starting in&nbsp;</span>
            <span className="font-semibold text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </div>
        </div>

        {isGoing ? (
          <>
            <h2 className="mt-3 text-[20px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              You&apos;re In
            </h2>

            <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {registration.confirmationMessage}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={cn(
                    buttonVariants({ variant: 'secondary' }),
                    'h-11 rounded-[10px] bg-[var(--surface-control)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-[#dfe0e6] md:h-9',
                  )}
                >
                  <CalendarPlus
                    className="size-4 text-[var(--text-secondary)]"
                    aria-hidden="true"
                  />
                  Add to Calendar
                </a>

                <TicketPassDialog
                  eventTitle={ticket.eventTitle}
                  attendeeName={ticket.attendeeName}
                  attendeeEmail={ticket.attendeeEmail}
                  qrCodeImageUrl={ticket.qrCodeImageUrl}
                  checkInCode={ticket.checkInCode}
                />
              </div>

              <InviteFriendDialog
                slug={eventSlug}
                eventTitle={eventTitle}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog
                slug={eventSlug}
                eventTitle={eventTitle}
              />
              .
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-3 text-[20px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              Registration Cancelled
            </h2>

            <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              Your spot for {registration.attendeeEmail} has been cancelled. You
              can rejoin this meetup anytime below.
            </p>

            <div className="mt-4">
              <RestoreRegistrationButton slug={eventSlug} />
            </div>
          </>
        )}
      </div>

      {isGoing ? (
        <div className="border-t border-[var(--border-subtle)]">
          <ReminderDialog
            slug={eventSlug}
            title={registration.readiness.title}
            initialChannel={registration.readiness.reminderChannel}
            profileComplete={registration.readiness.profileComplete}
          />
        </div>
      ) : null}
    </section>
  );
}
