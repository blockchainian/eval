import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/invite-friend-dialog';
import { ReminderPreferenceDialog } from '@/features/registration/reminder-preference-dialog';
import { RestoreRegistrationButton } from '@/features/registration/restore-registration-button';
import { TicketPassDialog } from '@/features/registration/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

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
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-label="Event registration"
      className="overflow-hidden rounded-2xl border border-[rgba(19,21,23,0.06)] bg-[#f8f8fa] shadow-[0_1px_2px_rgba(19,21,23,0.03)]"
    >
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full object-cover"
          />

          {isGoing ? (
            <span className="inline-flex items-center rounded-full bg-[#eeedf1] px-3 py-1 text-[13px] font-medium text-[#5c6168]">
              Starting in&nbsp;
              <span className="font-semibold text-[#c85d17]">
                {startsInLabel}
              </span>
            </span>
          ) : null}
        </div>

        {isGoing ? (
          <>
            <h2 className="mt-3 text-[20px] font-bold tracking-[-0.02em] text-[#131517]">
              You&apos;re In
            </h2>
            <p className="mt-1 text-[14px] text-[#5c6168]">
              {registration.confirmationMessage}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download="ruby-sg-november-meetup.ics"
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-lg bg-[#eeedf1] px-3 text-[13px] font-medium text-[#3d4147] transition-colors hover:bg-[#e5e4e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#131517]/25 max-md:min-h-[44px] motion-reduce:transition-none"
                >
                  <CalendarPlus className="size-3.5" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <TicketPassDialog ticket={ticket} />

                <a
                  href="/api/calendar"
                  download="ruby-sg-november-meetup.ics"
                  aria-label="Add to Apple Wallet"
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg bg-[#eeedf1] transition-colors hover:bg-[#e5e4e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#131517]/25 max-md:min-h-[44px] max-md:min-w-[44px] motion-reduce:transition-none"
                >
                  <Image
                    src="/images/apple-wallet.svg"
                    alt=""
                    width={18}
                    height={15}
                    unoptimized
                  />
                </a>
              </div>

              <InviteFriendDialog invitedEmails={registration.invitedEmails} />
            </div>

            <p className="mt-4 text-[13px] text-[#5c6168]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-3 text-[20px] font-bold tracking-[-0.02em] text-[#131517]">
              Registration Cancelled
            </h2>
            <p className="mt-1 text-[14px] text-[#5c6168]">
              You are no longer registered for this event. You can register
              again below.
            </p>
            <div className="mt-4">
              <RestoreRegistrationButton />
            </div>
          </>
        )}
      </div>

      {isGoing ? (
        <div className="border-t border-[rgba(19,21,23,0.06)]">
          <ReminderPreferenceDialog readiness={registration.readiness} />
        </div>
      ) : null}
    </section>
  );
}
