import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { inviteFriend } from '@/features/event/actions/event-actions';
import { CancelRegistrationDialog } from '@/features/event/components/cancel-registration-dialog';
import { FormDialog } from '@/features/event/components/form-dialog';
import { RegisterAgainButton } from '@/features/event/components/register-again-button';
import { ReminderDialog } from '@/features/event/components/reminder-dialog';
import { TicketDialog } from '@/features/event/components/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

const softButtonClass = cn(
  buttonVariants({ variant: 'soft', size: 'compact' }),
  'rounded-md text-[15px] [&_svg]:size-[18px]',
);

function ConfirmationMessage({ message, email }: { message: string; email: string }) {
  const index = message.indexOf(email);
  if (index === -1) {
    return <>{message}</>;
  }

  return (
    <>
      {message.slice(0, index)}
      <span className="font-medium text-ink">{email}</span>
      {message.slice(index + email.length)}
    </>
  );
}

export function RegistrationCard({ registration, ticket, startsInLabel }: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-2xl border border-hairline bg-card/80 px-[18px] pt-5 shadow-[0_1px_3px_rgba(19,21,23,0.04)]"
    >
      <div className="flex items-start justify-between gap-3">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className={cn('size-10 rounded-full object-cover', !isGoing && 'grayscale')}
        />
        {isGoing ? (
          <p className="rounded-full bg-control/70 px-2.5 py-1 text-sm text-ink-tertiary">
            Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
          </p>
        ) : null}
      </div>

      {isGoing ? (
        <>
          <h2 id="registration-heading" className="mt-3 text-[22px] leading-7 font-bold text-ink">
            You&apos;re In
          </h2>
          <p className="mt-1 text-base text-ink-secondary md:text-[15.5px]">
            <ConfirmationMessage
              message={registration.confirmationMessage}
              email={registration.attendeeEmail}
            />
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href="/api/calendar" download className={softButtonClass}>
              <CalendarPlus aria-hidden="true" strokeWidth={1.75} />
              Add to Calendar
            </a>
            <TicketDialog
              eventTitle={ticket.eventTitle}
              attendeeName={ticket.attendeeName}
              attendeeEmail={ticket.attendeeEmail}
              qrCodeImageUrl={ticket.qrCodeImageUrl}
              checkInCode={ticket.checkInCode}
            />
            <FormDialog
              trigger={
                <>
                  <Forward aria-hidden="true" strokeWidth={1.75} />
                  Invite a Friend
                </>
              }
              triggerClassName={cn(softButtonClass, 'sm:ml-auto')}
              title="Invite a Friend"
              description="Send an invitation to this event by email."
              field={{
                name: 'email',
                label: 'Friend’s email',
                type: 'email',
                placeholder: 'friend@example.com',
              }}
              submitLabel="Send Invite"
              action={inviteFriend}
            >
              {registration.invitedEmails.length > 0 ? (
                <div className="mt-4">
                  <h3 className="text-sm font-medium text-ink">Already invited</h3>
                  <ul aria-label="Invited friends" className="mt-1 flex flex-col gap-0.5 text-sm text-ink-secondary">
                    {registration.invitedEmails.map((email) => (
                      <li key={email} className="truncate">
                        {email}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </FormDialog>
          </div>

          <p className="mt-4 text-[15px] text-ink-secondary">
            No longer able to attend? Notify the host by <CancelRegistrationDialog />.
          </p>

          <div className="mt-5 border-t border-hairline">
            <ReminderDialog
              title={registration.readiness.title}
              summary={registration.readiness.summary}
              reminderChannel={registration.readiness.reminderChannel}
            />
          </div>
        </>
      ) : (
        <div className="pb-5">
          <h2 id="registration-heading" className="mt-3 text-[22px] leading-7 font-bold text-ink">
            Registration Cancelled
          </h2>
          <p className="mt-1 mb-4 text-base text-ink-secondary">
            You&apos;re no longer on the guest list for this event. Changed your mind?
          </p>
          <RegisterAgainButton />
        </div>
      )}
    </section>
  );
}
