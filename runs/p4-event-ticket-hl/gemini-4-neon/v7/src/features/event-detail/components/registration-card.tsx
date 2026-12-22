import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/event-detail/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/components/invite-friend-dialog';
import { RegisterAgainButton } from '@/features/event-detail/components/register-again-button';
import { ReminderChannelDialog } from '@/features/event-detail/components/reminder-channel-dialog';
import { TicketQrDialog } from '@/features/event-detail/components/ticket-qr-dialog';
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
      className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(19,21,23,0.03)]"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full object-cover ring-1 ring-black/10"
          />

          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-control)]/80 px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>Starting in</span>
            <span className="font-semibold text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </span>
        </div>

        {isGoing ? (
          <>
            <h2 className="mt-3 text-[22px] leading-tight font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              You&apos;re In
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {registration.confirmationMessage}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={cn(
                    buttonVariants({ variant: 'secondary' }),
                    'min-h-11 rounded-lg bg-[var(--surface-control)] px-3 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-8 md:min-h-0',
                  )}
                >
                  <CalendarPlus className="size-3.5" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <TicketQrDialog
                  eventTitle={ticket.eventTitle}
                  attendeeName={ticket.attendeeName}
                  attendeeEmail={ticket.attendeeEmail}
                  qrCodeImageUrl={ticket.qrCodeImageUrl}
                />

                <a
                  href="/api/calendar"
                  download
                  aria-label="Add pass to Apple Wallet"
                  title="Apple Wallet"
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'icon' }),
                    'size-11 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] md:size-8',
                  )}
                >
                  <Image
                    src="/images/apple-wallet.svg"
                    alt=""
                    width={18}
                    height={15}
                    className="h-[15px] w-[18px]"
                  />
                </a>
              </div>

              <InviteFriendDialog
                eventSlug={eventSlug}
                eventTitle={eventTitle}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13px] text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog
                eventSlug={eventSlug}
                eventTitle={eventTitle}
              />
              .
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-3 text-[22px] leading-tight font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              Registration Cancelled
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Your registration for {eventTitle} has been cancelled.
            </p>
            <div className="mt-4">
              <RegisterAgainButton eventSlug={eventSlug} />
            </div>
          </>
        )}
      </div>

      {isGoing ? (
        <div className="border-t border-[var(--border-subtle)]">
          <ReminderChannelDialog
            eventSlug={eventSlug}
            title={registration.readiness.title}
            profileComplete={registration.readiness.profileComplete}
            initialChannel={registration.readiness.reminderChannel}
          />
        </div>
      ) : null}
    </section>
  );
}
