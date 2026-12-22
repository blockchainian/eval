import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';
import { AppleWalletDialog, InviteFriendDialog } from './action-dialogs';
import { CancelRegistrationDialog, RegisterAgainButton, ReminderDialog } from './registration-controls';
import { TicketDialog } from './ticket-dialog';

function ConfirmationMessage({ message, email }: { message: string; email: string }) {
  const emailStart = email ? message.indexOf(email) : -1;
  if (emailStart < 0) {
    return message;
  }

  return (
    <>
      {message.slice(0, emailStart)}
      <strong className="font-medium text-[var(--text-primary)]">{email}</strong>
      {message.slice(emailStart + email.length)}
    </>
  );
}

export function RegistrationCard({ registration, ticket, startsIn }: {
  registration: EventRegistration;
  ticket: EventTicket;
  startsIn: string;
}) {
  return (
    <section aria-labelledby="registration-status" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
      <div className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Image src={registration.attendeeAvatarUrl} alt="" width={42} height={42} className="rounded-full" />
          <span className="rounded-full bg-[var(--surface-control)] px-2.5 py-1 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
            Starting in <strong className="font-semibold text-[var(--accent-countdown)]">{startsIn}</strong>
          </span>
        </div>

        {registration.status === 'going' ? (
          <>
            <h2 id="registration-status" className="text-xl font-bold tracking-tight">You&apos;re In</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]">
              <ConfirmationMessage message={registration.confirmationMessage} email={registration.attendeeEmail} />
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <a href="/api/calendar" className={cn(buttonVariants({ variant: 'secondary' }), 'max-md:h-11')}>
                  <CalendarPlus size={17} /> Add to Calendar
                </a>
                {ticket.status === 'valid' && <TicketDialog eventTitle={ticket.eventTitle} attendeeName={ticket.attendeeName}
                  attendeeEmail={ticket.attendeeEmail} qrCodeImageUrl={ticket.qrCodeImageUrl} />}
                <AppleWalletDialog />
              </div>
              <div className="ml-auto"><InviteFriendDialog /></div>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] max-md:mt-3">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <>
            <h2 id="registration-status" className="text-xl font-bold tracking-tight">Registration Canceled</h2>
            <p className="mb-4 mt-1 text-sm text-[var(--text-secondary)]">Your spot has been released. You can register again if your plans change.</p>
            <RegisterAgainButton />
          </>
        )}
      </div>
      <div className="border-t border-[var(--border-subtle)]">
        <ReminderDialog title={registration.readiness.title} summary={registration.readiness.summary}
          reminderChannel={registration.readiness.reminderChannel} />
      </div>
    </section>
  );
}
