import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { buttonVariants } from '@/components/ui/button';
import { inviteFriend } from '@/features/registration/actions';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { ReminderDialog } from '@/features/registration/reminder-dialog';
import { RestoreRegistrationButton } from '@/features/registration/restore-registration-button';
import { TicketPassDialog } from '@/features/registration/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

const actionClassName = 'h-11 gap-1.5 bg-control px-3 text-sm text-soft md:h-[30px]';
const iconActionClassName = 'size-11 bg-control text-soft md:size-[30px]';

export function RegistrationCard({ registration, ticket, startsInLabel }: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section aria-label="Your registration" className="rounded-2xl border border-line bg-card shadow-sm">
      <div className="px-[19px] pt-[19px] pb-4">
        {/* Attendee and countdown */}
        <div className="flex items-start justify-between gap-3">
          <Image src={registration.attendeeAvatarUrl} alt="" width={40} height={40} className="size-10 rounded-full" />
          {isGoing && (
            <p className="rounded-full bg-control/70 px-2 py-[3px] text-sm text-soft">
              Starting in <span className="text-countdown">{startsInLabel}</span>
            </p>
          )}
        </div>

        {isGoing ? (
          <>
            {/* Confirmation */}
            <h2 className="mt-2.5 text-xl leading-7 font-semibold text-ink">You’re In</h2>
            <p className="mt-0.5 text-base leading-6 tracking-[-0.017em] text-soft [overflow-wrap:anywhere] md:-mr-2">
              <ConfirmationMessage message={registration.confirmationMessage} email={registration.attendeeEmail} />
            </p>

            {/* Ticket actions */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a href="/api/calendar" download className={cn(buttonVariants({ variant: 'secondary' }), actionClassName)}>
                <CalendarPlus aria-hidden className="size-3.5" />
                Add to Calendar
              </a>

              <TicketPassDialog
                triggerClassName={cn(buttonVariants({ variant: 'secondary', size: 'icon' }), iconActionClassName)}
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
              />

              <button
                type="button"
                aria-label="Add to Apple Wallet"
                className={cn(buttonVariants({ variant: 'secondary', size: 'icon' }), iconActionClassName)}
              >
                <Image src="/images/apple-wallet.svg" alt="" width={16} height={13} className="h-auto w-4" />
              </button>

              <FormDialog
                triggerContent={
                  <>
                    <Forward aria-hidden className="size-3.5" />
                    Invite a Friend
                  </>
                }
                triggerClassName={cn(buttonVariants({ variant: 'secondary' }), actionClassName, 'ml-auto')}
                title="Invite a Friend"
                description="Send an invitation to this event by email."
                fieldName="email"
                fieldLabel="Friend’s email"
                fieldType="email"
                submitLabel="Send Invite"
                submitForm={inviteFriend}
              />
            </div>

            {/* Cancellation */}
            <p className="mt-3 text-sm leading-5 text-muted">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-2.5 text-xl leading-7 font-semibold text-ink">Registration Canceled</h2>
            <p className="mt-0.5 text-base leading-6 text-soft">
              You are no longer on the guest list. Changed your mind?
            </p>
            <RestoreRegistrationButton />
          </>
        )}
      </div>

      {isGoing && (
        <div className="mx-4 border-t border-line">
          <ReminderDialog
            title={registration.readiness.title}
            summary={registration.readiness.summary}
            reminderChannel={registration.readiness.reminderChannel}
          />
        </div>
      )}
    </section>
  );
}

function ConfirmationMessage({ message, email }: { message: string; email: string }) {
  const emailStart = message.indexOf(email);
  if (emailStart === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, emailStart)}
      <strong className="font-semibold">{email}</strong>
      {message.slice(emailStart + email.length)}
    </>
  );
}
