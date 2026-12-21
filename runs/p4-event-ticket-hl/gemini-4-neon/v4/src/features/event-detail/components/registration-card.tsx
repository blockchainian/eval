import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/event-detail/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/components/invite-friend-dialog';
import { ReminderDialog } from '@/features/event-detail/components/reminder-dialog';
import { RestoreRegistrationButton } from '@/features/event-detail/components/restore-registration-button';
import { TicketModal } from '@/features/event-detail/components/ticket-modal';
import type { EventDetail, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventTitle: string;
  startsInLabel: string;
  registration: EventDetail['registration'];
  ticket: EventTicket;
}

export function RegistrationCard({
  eventTitle,
  startsInLabel,
  registration,
  ticket,
}: RegistrationCardProps) {
  if (registration.status === 'cancelled') {
    return (
      <section
        aria-labelledby="registration-status-heading"
        className="mt-6 overflow-hidden rounded-2xl border border-black/[0.07] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      >
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
              <Image
                src={registration.attendeeAvatarUrl}
                alt={registration.attendeeName}
                width={40}
                height={40}
                className="size-full object-cover"
              />
            </div>

            <span className="inline-flex items-center rounded-full bg-[#eceef1] px-3 py-1 text-[12.5px] font-medium text-[var(--text-secondary)]">
              Cancelled
            </span>
          </div>

          <h2
            id="registration-status-heading"
            className="mt-3 text-[21px] leading-tight font-bold tracking-[-0.015em] text-[var(--text-primary)]"
          >
            Registration Cancelled
          </h2>

          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)]">
            You have cancelled your registration for {eventTitle}. Changed your
            mind? You can reclaim your spot below.
          </p>

          <div className="mt-4">
            <RestoreRegistrationButton />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="registration-status-heading"
      className="mt-6 overflow-hidden rounded-2xl border border-black/[0.07] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-3 py-1 text-[12.5px] font-medium text-[var(--text-secondary)]">
            <span>Starting in</span>
            <span className="font-semibold text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </div>
        </div>

        <h2
          id="registration-status-heading"
          className="mt-3 text-[21px] leading-tight font-bold tracking-[-0.015em] text-[var(--text-primary)]"
        >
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
                buttonVariants({ variant: 'secondary', size: 'default' }),
                'min-h-11 rounded-[9px] bg-[var(--surface-control)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-[34px] md:min-h-0',
              )}
            >
              <CalendarPlus
                className="size-3.5 stroke-[1.8]"
                aria-hidden="true"
              />
              <span>Add to Calendar</span>
            </a>

            <TicketModal
              ticket={{
                eventTitle: ticket.eventTitle,
                attendeeName: ticket.attendeeName,
                attendeeEmail: ticket.attendeeEmail,
                qrCodeImageUrl: ticket.qrCodeImageUrl,
                checkInCode: ticket.checkInCode,
              }}
            />
          </div>

          <InviteFriendDialog
            eventTitle={eventTitle}
            initialInvitedEmails={registration.invitedEmails}
          />
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          No longer able to attend? Notify the host by{' '}
          <CancelRegistrationDialog eventTitle={eventTitle} />.
        </p>
      </div>

      <div className="border-t border-black/[0.06]">
        <ReminderDialog
          title={registration.readiness.title}
          initialChannel={registration.readiness.reminderChannel}
          initialSummary={registration.readiness.summary}
        />
      </div>
    </section>
  );
}
