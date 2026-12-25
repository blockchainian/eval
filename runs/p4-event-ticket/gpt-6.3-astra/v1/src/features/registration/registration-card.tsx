import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { AppleWallet } from './apple-wallet';
import { CancelRegistration, RegisterAgain } from './attendance';
import { ReminderSettings } from './reminder-settings';
import { TicketPass } from './ticket-pass';

type RegistrationCardProps = {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
  invite: ReactNode;
};

function ConfirmationMessage({ confirmationMessage, attendeeEmail }: EventRegistration) {
  const emailStart = confirmationMessage.indexOf(attendeeEmail);
  if (emailStart < 0) {
    return confirmationMessage;
  }

  return (
    <>
      {confirmationMessage.slice(0, emailStart)}
      <span className="font-medium text-(--text-primary)">{attendeeEmail}</span>
      {confirmationMessage.slice(emailStart + attendeeEmail.length)}
    </>
  );
}

export function RegistrationCard({
  registration,
  ticket,
  startsInLabel,
  invite,
}: RegistrationCardProps) {
  return (
    <section className="rounded-2xl border border-(--border-subtle) bg-(--surface-card) text-sm">
      <div className="p-4 lg:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <Image
            className="rounded-full"
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
          />
          <p className="flex items-center gap-1.5 rounded-full bg-(--surface-control) px-3 py-1.5 text-xs font-medium text-(--text-secondary)">
            Starting in{' '}
            <span className="text-[19px] leading-5 font-bold text-(--accent-countdown) tabular-nums">
              {startsInLabel}
            </span>
          </p>
        </div>

        {registration.status === 'going' ? (
          <>
            <h2 className="text-xl font-semibold tracking-tight">You&apos;re In</h2>
            <p className="mt-1 wrap-anywhere text-(--text-secondary)">
              <ConfirmationMessage {...registration} />
            </p>

            <div className="my-4 flex flex-wrap items-center gap-2">
              <a
                href="/api/calendar"
                download
                className={buttonVariants({
                  variant: 'secondary',
                  className: 'max-md:h-11 max-md:grow',
                })}
              >
                <CalendarPlus size={17} />
                Add to Calendar
              </a>
              <TicketPass ticket={ticket} />
              <AppleWallet />
              <div className="ml-auto max-md:w-full">{invite}</div>
            </div>

            <p className="text-[13px] leading-5 text-(--text-secondary)">
              No longer able to attend? Notify the host by <CancelRegistration />.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-xl font-semibold tracking-tight">Registration Canceled</h2>
            <p className="mt-1 mb-4 text-(--text-secondary)">
              Your ticket is no longer valid. Register again to attend.
            </p>
            <RegisterAgain />
          </>
        )}
      </div>

      <ReminderSettings readiness={registration.readiness} />
    </section>
  );
}
