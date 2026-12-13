import Image from 'next/image';
import type { ReactNode } from 'react';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { AppleWalletDialog } from '@/features/event-detail/components/apple-wallet-dialog';
import { CancelRegistrationDialog } from '@/features/event-detail/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/components/invite-friend-dialog';
import { ReminderPreferenceDialog } from '@/features/event-detail/components/reminder-preference-dialog';
import { RestoreRegistrationButton } from '@/features/event-detail/components/restore-registration-button';
import type { EventDetail } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  event: EventDetail;
  checkInCode: string;
  ticketTrigger: ReactNode;
}

export function RegistrationCard({
  event,
  checkInCode,
  ticketTrigger,
}: RegistrationCardProps) {
  const { registration, schedule, venue } = event;
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-status-heading"
      className="rounded-2xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa]"
    >
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="relative size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-[rgba(19,21,23,0.1)]">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,23,0.07)] bg-white px-3 py-1 text-xs font-medium text-[#5c6168]">
            <span>Starting in</span>
            <span className="font-semibold text-[#c85d17] tabular-nums">
              {schedule.startsInLabel}
            </span>
          </div>
        </div>

        {isGoing ? (
          <div className="mt-4">
            <h2
              id="registration-status-heading"
              className="text-[22px] leading-tight font-bold tracking-[-0.02em] text-[#131517]"
            >
              You&apos;re In
            </h2>

            <p className="mt-1.5 text-[14px] leading-relaxed text-[#5c6168]">
              A confirmation email has been sent to{' '}
              <span className="font-medium break-words text-[#131517]">
                {registration.attendeeEmail}
              </span>
              .
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download={`${event.slug}.ics`}
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'default' }),
                    'text-[13.5px] font-medium text-[#131517]',
                  )}
                >
                  <CalendarPlus
                    className="size-4 text-[#5c6168]"
                    strokeWidth={1.9}
                  />
                  <span>Add to Calendar</span>
                </a>

                {ticketTrigger}

                <AppleWalletDialog
                  eventTitle={event.title}
                  displayDate={schedule.displayDate}
                  displayTimeRange={schedule.displayTimeRange}
                  venueName={venue.name}
                  venueAddress={venue.address}
                  attendeeName={registration.attendeeName}
                  checkInCode={checkInCode}
                />
              </div>

              <InviteFriendDialog
                eventTitle={event.title}
                initialInvitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-[#5c6168]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog eventTitle={event.title} />.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <h2
              id="registration-status-heading"
              className="text-[22px] leading-tight font-bold tracking-[-0.02em] text-[#131517]"
            >
              Registration Canceled
            </h2>

            <p className="mt-1.5 text-[14px] leading-relaxed text-[#5c6168]">
              Your spot for {event.title} has been released and your QR ticket
              is no longer active.
            </p>

            <div className="mt-4">
              <RestoreRegistrationButton />
            </div>
          </div>
        )}
      </div>

      {isGoing ? (
        <div className="border-t border-[rgba(19,21,23,0.08)]">
          <ReminderPreferenceDialog readiness={registration.readiness} />
        </div>
      ) : null}
    </section>
  );
}
