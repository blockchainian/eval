import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { InviteFriendDialog } from '@/features/event/event-message-dialogs';
import { registrationControl } from '@/features/event/registration-control';
import { CancelRegistrationDialog, RegisterAgain } from '@/features/event/registration-status';
import { ReminderDialog } from '@/features/event/reminder-dialog';
import { TicketDialog } from '@/features/event/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

export function RegistrationCard({ slug, registration, startsIn, ticket }: {
  slug: string;
  registration: EventRegistration;
  startsIn: string;
  ticket: EventTicket;
}) {
  const isGoing = registration.status === 'going';
  const { attendeeEmail, confirmationMessage, readiness } = registration;
  const [beforeEmail, afterEmail] = confirmationMessage.split(attendeeEmail);

  return (
    <section aria-labelledby="registration-title" className="rounded-xl border border-black/[.04] bg-[var(--surface-card)] p-[17px] shadow-[0_1px_3px_#00000014]">
      <div className="flex items-start justify-between gap-3">
        <Image src={registration.attendeeAvatarUrl} width={40} height={40} alt="" className="rounded-full" />
        {startsIn && (
          <span className="rounded-full bg-black/[.025] px-2.5 py-1 text-[13px] text-[var(--text-secondary)]">
            Starting in <strong className="font-semibold text-[var(--accent-countdown)]">{startsIn}</strong>
          </span>
        )}
      </div>

      <h2 id="registration-title" className="mt-2.5 text-[22px] font-bold tracking-tight">
        {isGoing ? "You're In" : 'Registration Cancelled'}
      </h2>
      {isGoing ? (
        <>
          <p className="mt-0.5 leading-6 break-words text-[var(--text-secondary)] xl:text-[15px]">
            {beforeEmail}{afterEmail !== undefined && <><strong className="font-semibold">{attendeeEmail}</strong>{afterEmail}</>}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href="/api/calendar" className={registrationControl}><CalendarPlus size={16} aria-hidden /> Add to Calendar</a>
            {ticket.status === 'valid' && (
              <TicketDialog eventTitle={ticket.eventTitle} attendeeName={ticket.attendeeName} attendeeEmail={ticket.attendeeEmail} qrCodeImageUrl={ticket.qrCodeImageUrl} />
            )}
            <InviteFriendDialog slug={slug} />
          </div>

          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            No longer able to attend? Notify the host by <CancelRegistrationDialog slug={slug} />.
          </p>

          <div className="mt-4 border-t border-black/[.07] pt-4">
            <ReminderDialog slug={slug} title={readiness.title} summary={readiness.summary} reminderChannel={readiness.reminderChannel} />
          </div>
        </>
      ) : (
        <RegisterAgain slug={slug} />
      )}
    </section>
  );
}
