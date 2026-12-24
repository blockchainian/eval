import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/invite-friend-dialog';
import { RegisterAgainButton } from '@/features/registration/register-again-button';
import { ReminderDialog } from '@/features/registration/reminder-dialog';
import { TicketDialog } from '@/features/registration/ticket-dialog';
import { WalletButton } from '@/features/registration/wallet-button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

export function RegistrationCard({
  registration,
  startsInLabel,
  ticket,
}: {
  registration: EventRegistration;
  startsInLabel: string;
  ticket: EventTicket;
}) {
  const [messageLead, ...messageRest] = registration.confirmationMessage.split(
    registration.attendeeEmail,
  );

  return (
    <section
      aria-label="Registration"
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
    >
      <div className="p-4">
        {/* Attendee and countdown */}
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full"
          />
          <p className="rounded-full bg-[var(--surface-control)] px-3 py-1 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
            Starting in{' '}
            <span className="text-[var(--accent-countdown)]">{startsInLabel}</span>
          </p>
        </div>

        {registration.status === 'going' ? (
          <>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">
              You&apos;re In
            </h2>
            <p className="mt-1 text-sm break-words text-[var(--text-secondary)]">
              {messageLead}
              {messageRest.length > 0 && (
                <>
                  <span className="font-medium text-[var(--text-primary)]">
                    {registration.attendeeEmail}
                  </span>
                  {messageRest.join(registration.attendeeEmail)}
                </>
              )}
            </p>

            {/* Ticket actions */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a
                href="/api/calendar"
                className={cn(buttonVariants({ variant: 'secondary' }), 'max-md:h-11')}
              >
                <CalendarPlus aria-hidden className="size-4" />
                Add to Calendar
              </a>
              <TicketDialog
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
              />
              <WalletButton />
              <InviteFriendDialog />
            </div>

            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">
              Registration Canceled
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              You are no longer on the guest list. Changed your mind? You can
              register again.
            </p>
            <RegisterAgainButton />
          </>
        )}
      </div>

      <ReminderDialog
        title={registration.readiness.title}
        summary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel}
      />
    </section>
  );
}
