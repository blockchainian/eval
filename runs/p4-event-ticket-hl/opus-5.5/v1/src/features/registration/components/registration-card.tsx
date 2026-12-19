import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { buttonVariants } from '@/components/ui/button';
import { inviteFriendAction } from '@/features/registration/actions';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import { TicketPassDialog } from '@/features/registration/components/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

export interface RegistrationCardProps {
  eventTitle: string;
  startsInLabel: string;
  calendarHref: string;
  registration: EventRegistration;
  ticket: EventTicket;
}

const ACTION_BUTTON_CLASS_NAME = cn(
  buttonVariants({ variant: 'secondary' }),
  'gap-1.5 px-2.5 text-sm md:h-[30px] text-ink-secondary hover:text-ink [&_svg]:size-4',
);

/** Renders the API confirmation message with the attendee email emphasised. */
function ConfirmationMessage({ message, email }: { message: string; email: string }) {
  const index = message.indexOf(email);
  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <strong className="font-medium [overflow-wrap:anywhere] text-ink">{email}</strong>
      {message.slice(index + email.length)}
    </>
  );
}

export function RegistrationCard({
  eventTitle,
  startsInLabel,
  calendarHref,
  registration,
  ticket,
}: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-2xl border border-line bg-card px-4 pt-4 pb-3 shadow-[0_1px_3px_rgba(19,21,23,0.04)] md:px-5 md:pt-[18px]"
    >
      <div className="flex items-start justify-between gap-3">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className="size-10 rounded-full object-cover"
        />
        <p className="rounded-full bg-control px-2.5 py-1 text-[13px] leading-[17px] text-ink-secondary">
          Starting in <span className="font-medium text-accent-countdown">{startsInLabel}</span>
        </p>
      </div>

      {isGoing ? (
        <>
          <h2 id="registration-heading" className="mt-3.5 text-xl leading-[26px] font-bold tracking-[-0.01em] text-ink">
            You&rsquo;re In
          </h2>
          <p className="mt-1 text-[15px] leading-6 text-ink-secondary">
            <ConfirmationMessage
              message={registration.confirmationMessage}
              email={registration.attendeeEmail}
            />
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href={calendarHref} download className={ACTION_BUTTON_CLASS_NAME}>
              <CalendarPlus aria-hidden strokeWidth={1.75} />
              Add to Calendar
            </a>
            {ticket.status === 'valid' ? (
              <TicketPassDialog
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
                checkInCode={ticket.checkInCode}
              />
            ) : null}
            <div className="sm:ml-auto">
              <FormDialog
                trigger={<button type="button" className={ACTION_BUTTON_CLASS_NAME} />}
                triggerLabel={
                  <>
                    <Forward aria-hidden strokeWidth={1.75} />
                    Invite a Friend
                  </>
                }
                title="Invite a Friend"
                description={`Send an invitation to ${eventTitle}.`}
                field={{ name: 'email', label: 'Email', kind: 'email', placeholder: 'friend@example.com' }}
                submitLabel="Send Invite"
                action={inviteFriendAction}
              />
            </div>
          </div>

          <p className="mt-3 text-[13.5px] leading-[21px] text-ink-secondary">
            No longer able to attend? Notify the host by{' '}
            <CancelRegistrationDialog eventTitle={eventTitle} />.
          </p>

          <div className="mt-4 border-t border-line pt-3.5">
            <ReminderDialog
              title={registration.readiness.title}
              summary={registration.readiness.summary}
              reminderChannel={registration.readiness.reminderChannel}
            />
          </div>
        </>
      ) : (
        <div className="pb-2">
          <h2 id="registration-heading" className="mt-3.5 text-xl leading-[26px] font-bold tracking-[-0.01em] text-ink">
            Registration Cancelled
          </h2>
          <p className="mt-1 mb-4 text-[15.5px] leading-6 text-ink-secondary">
            You&rsquo;re no longer going to {eventTitle}. Changed your mind? You can register again.
          </p>
          <RegisterAgainButton />
        </div>
      )}
    </section>
  );
}
