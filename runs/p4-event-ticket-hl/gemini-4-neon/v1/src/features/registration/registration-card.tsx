import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/invite-friend-dialog';
import { ReminderDialog } from '@/features/registration/reminder-dialog';
import { RestoreRegistrationButton } from '@/features/registration/restore-registration-button';
import { TicketModal } from '@/features/registration/ticket-modal';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

export function RegistrationCard({
  registration,
  ticket,
  startsInLabel,
}: RegistrationCardProps) {
  if (registration.status === 'cancelled') {
    return (
      <section
        aria-label="Registration status"
        className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(19,21,23,0.04)]"
      >
        <div className="p-5">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full object-cover"
          />
          <h2 className="mt-3 text-[20px] font-bold tracking-[-0.015em] text-[#131517]">
            Registration Cancelled
          </h2>
          <p className="mt-1 text-[14px] text-[#5c6168]">
            You canceled your registration for this event.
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
      aria-label="Registration status"
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(19,21,23,0.04)]"
    >
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full object-cover"
          />
          <div className="rounded-md bg-[#eeedf1] px-2.5 py-1 text-[12px] font-medium text-[#5c6168]">
            Starting in{' '}
            <span className="font-semibold text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </div>
        </div>

        <h2 className="mt-3 text-[20px] font-bold tracking-[-0.015em] text-[#131517]">
          You&apos;re In
        </h2>
        <p className="mt-1 text-[14px] text-[#5c6168]">
          {registration.confirmationMessage}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/calendar"
              download
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'sm' }),
                'h-11 rounded-lg bg-[#eeedf1] px-3 text-[13px] font-medium text-[#3f444a] hover:bg-[#e4e3e8] md:h-8',
              )}
            >
              <CalendarPlus className="size-3.5" aria-hidden="true" />
              <span>Add to Calendar</span>
            </a>
            <TicketModal ticket={ticket} triggerVariant="qr" />
            <TicketModal ticket={ticket} triggerVariant="wallet" />
          </div>

          <InviteFriendDialog initialInvitedEmails={registration.invitedEmails} />
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-[#5c6168]">
          No longer able to attend? Notify the host by{' '}
          <CancelRegistrationDialog />.
        </p>
      </div>

      <div className="border-t border-[var(--border-subtle)]">
        <ReminderDialog readiness={registration.readiness} />
      </div>
    </section>
  );
}
