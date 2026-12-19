import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { MessageDialog } from './message-dialog';
import { RegistrationControl, ReminderDialog } from './registration-controls';
import { TicketPass } from './ticket-pass';

interface RegistrationProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

export function Registration({ registration, ticket, startsInLabel }: RegistrationProps) {
  const { status, attendeeAvatarUrl, attendeeEmail, confirmationMessage, readiness } = registration;
  const [before, after] = confirmationMessage.split(attendeeEmail);
  const going = status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-[20px] border border-(--border-subtle) bg-(--surface-card)"
    >
      <div className="p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Image src={attendeeAvatarUrl} alt="" width={44} height={44} className="rounded-full" />
          <span className="rounded-full bg-orange-100/60 px-3 py-1.5 text-xs font-medium tabular-nums">
            Starting in{' '}
            <strong className="font-semibold text-[color-mix(in_srgb,var(--accent-countdown)_80%,black)]">
              {startsInLabel}
            </strong>
          </span>
        </div>
        <h2 id="registration-heading" className="mt-4 text-2xl font-bold tracking-tight">
          {going ? "You're In" : 'Registration Canceled'}
        </h2>
        {going ? (
          <>
            <p className="mt-1 text-sm wrap-anywhere text-(--text-secondary)">
              {before}
              {after !== undefined && <strong className="font-medium text-(--text-primary)">{attendeeEmail}</strong>}
              {after}
            </p>
            <div className="my-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={buttonVariants({ variant: 'secondary', className: 'max-md:h-11' })}
                >
                  <CalendarPlus size={17} aria-hidden /> Add to Calendar
                </a>
                <TicketPass ticket={ticket} />
              </div>
              <MessageDialog kind="invite" />
            </div>
          </>
        ) : (
          <p className="mt-1 mb-5 text-sm text-(--text-secondary)">
            Your ticket is no longer valid. Register again to reactivate it.
          </p>
        )}
        <RegistrationControl status={status} />
      </div>
      <ReminderDialog title={readiness.title} summary={readiness.summary} reminderChannel={readiness.reminderChannel} />
    </section>
  );
}
