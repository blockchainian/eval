import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { TextFormDialog } from '@/components/text-form-dialog';
import { inviteFriend } from '@/features/registration/actions';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/registration/register-again-button';
import { ReminderDialog } from '@/features/registration/reminder-dialog';
import { TicketDialog } from '@/features/registration/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

const actionClassName = cn(
  buttonVariants({ variant: 'secondary' }),
  'h-11 gap-1.5 rounded-lg bg-[#f0eff2] px-3 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:h-[30px] md:px-2.5',
);

const iconActionClassName = cn(actionClassName, 'w-11 px-0 md:w-[27px] md:px-0');

export function RegistrationCard({ registration, ticket, startsInLabel }: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-xl border border-[#e8e9eb] bg-[var(--surface-card)] shadow-[0_1px_4px_rgba(0,0,0,0.04)]"
    >
      <div className="px-4 pt-4 pb-4 md:px-5 md:pt-[19px] md:pb-3.5">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full"
          />
          <p className="rounded-full bg-[#eff1f3] px-2.5 py-1 text-[13px] leading-[18px] text-[var(--text-secondary)]">
            Starting in <span className="font-medium text-[var(--accent-countdown)]">{startsInLabel}</span>
          </p>
        </div>

        {isGoing ? (
          <>
            <h2 id="registration-heading" className="mt-2.5 text-[21px] leading-7 font-semibold text-[var(--text-primary)]">
              You&apos;re In
            </h2>
            <p className="mt-0.5 text-base leading-6 text-[var(--text-secondary)]">
              <ConfirmationMessage
                message={registration.confirmationMessage}
                email={registration.attendeeEmail}
              />
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 md:gap-[11px]">
              <a href="/api/calendar" download className={actionClassName}>
                <CalendarPlus className="size-4" aria-hidden />
                Add to Calendar
              </a>
              <TicketDialog
                ticket={{
                  eventTitle: ticket.eventTitle,
                  attendeeName: ticket.attendeeName,
                  attendeeEmail: ticket.attendeeEmail,
                  qrCodeImageUrl: ticket.qrCodeImageUrl,
                  checkInCode: ticket.checkInCode,
                }}
                triggerClassName={iconActionClassName}
              />
              <TextFormDialog
                trigger={
                  <>
                    <Forward className="size-4" aria-hidden />
                    Invite a Friend
                  </>
                }
                triggerClassName={cn(actionClassName, 'sm:ml-auto')}
                title="Invite a Friend"
                description="We'll email them a link to this event."
                field={{
                  name: 'email',
                  label: 'Email address',
                  type: 'email',
                  placeholder: 'friend@example.com',
                }}
                submitLabel="Send Invite"
                action={inviteFriend}
              />
            </div>

            <p className="mt-5 text-sm leading-6 text-[var(--text-secondary)] md:mt-2.5">
              No longer able to attend? Notify the host by{' '}
              <span className="whitespace-nowrap">
                <CancelRegistrationDialog triggerClassName="inline cursor-pointer py-3.5 text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-[5px] transition-colors hover:text-[var(--text-primary)] md:py-0" />
                .
              </span>
            </p>
          </>
        ) : (
          <>
            <h2 id="registration-heading" className="mt-2.5 text-[21px] leading-7 font-semibold text-[var(--text-primary)]">
              You&apos;re Not Going
            </h2>
            <p className="mt-0.5 mb-4 text-base leading-6 text-[var(--text-secondary)]">
              Your registration has been cancelled and your ticket is no longer valid. Changed your
              mind? You can register again.
            </p>
            <RegisterAgainButton />
          </>
        )}
      </div>

      {isGoing ? (
        <div className="mx-4 border-t border-[#ebebed] py-3 md:mx-5 md:py-[13px]">
          <ReminderDialog readiness={registration.readiness} />
        </div>
      ) : null}
    </section>
  );
}

function ConfirmationMessage({ message, email }: { message: string; email: string }) {
  const index = message.indexOf(email);

  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <span className="font-medium [overflow-wrap:anywhere]">{email}</span>
      {message.slice(index + email.length)}
    </>
  );
}
