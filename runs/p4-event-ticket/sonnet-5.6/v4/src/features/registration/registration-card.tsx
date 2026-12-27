import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';
import { inviteFriend } from './actions';
import { CancelRegistrationDialog } from './cancel-registration-dialog';
import { RegisterAgainButton } from './register-again-button';
import { ReminderChannelDialog } from './reminder-channel-dialog';
import { TicketQrDialog } from './ticket-qr-dialog';

interface RegistrationCardProps {
  registration: EventRegistration;
  startsInLabel: string;
  ticket: EventTicket;
}

const ticketActionClassName = cn(
  buttonVariants({ variant: 'secondary' }),
  'h-[30px] gap-1.5 bg-control px-[17px] text-secondary max-md:h-11',
);

const ticketIconActionClassName = cn(ticketActionClassName, 'w-[30px] px-0 max-md:w-11');

export function RegistrationCard({ registration, startsInLabel, ticket }: RegistrationCardProps) {
  const isCancelled = registration.status === 'cancelled';

  return (
    <section
      aria-label="Registration"
      className="my-6 rounded-xl border border-subtle bg-card shadow-sm"
    >
      <div className="px-[18px] pt-[18px] pb-4">
        {/* Attendee and countdown */}
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full"
          />
          {!isCancelled && (
            <p className="rounded-full bg-control/50 px-3 py-0.5 text-[13px] leading-5 text-secondary">
              Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
            </p>
          )}
        </div>

        {isCancelled ? (
          <CancelledRegistrationNotice />
        ) : (
          <>
            {/* Confirmation */}
            <h2 className="mt-3 text-xl leading-7 font-semibold">You’re In</h2>
            <ConfirmationMessage
              message={registration.confirmationMessage}
              attendeeEmail={registration.attendeeEmail}
            />

            {/* Ticket actions */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a href="/api/calendar" className={ticketActionClassName}>
                <CalendarPlus aria-hidden className="size-3.5" />
                Add to Calendar
              </a>

              <TicketQrDialog
                triggerClassName={ticketIconActionClassName}
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
              />

              <button type="button" aria-label="Add to Apple Wallet" className={ticketIconActionClassName}>
                <Image src="/images/apple-wallet.svg" alt="" width={14} height={12} />
              </button>

              <div className="md:ml-auto">
                <FormDialog
                  triggerClassName={ticketActionClassName}
                  triggerContent={
                    <>
                      <ShareArrowIcon />
                      Invite a Friend
                    </>
                  }
                  title="Invite a Friend"
                  description="We will email them an invitation to this event."
                  fieldLabel="Friend's email"
                  fieldType="email"
                  submitLabel="Send Invite"
                  successMessage="Invitation sent."
                  submitAction={inviteFriend}
                />
              </div>
            </div>

            {/* Cancellation */}
            <p className="mt-3 text-sm text-secondary">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </>
        )}
      </div>

      {!isCancelled && (
        <div className="mx-[17px] border-t border-subtle">
          <ReminderChannelDialog
            title={registration.readiness.title}
            summary={registration.readiness.summary}
            reminderChannel={registration.readiness.reminderChannel}
          />
        </div>
      )}
    </section>
  );
}

function ConfirmationMessage({ message, attendeeEmail }: { message: string; attendeeEmail: string }) {
  const [leadingText, ...trailingTexts] = message.split(attendeeEmail);

  return (
    <p className="text-base leading-6 tracking-[-0.015em] break-words text-secondary">
      {leadingText}
      {trailingTexts.length > 0 && (
        <>
          <span className="font-medium">{attendeeEmail}</span>
          {trailingTexts.join(attendeeEmail)}
        </>
      )}
    </p>
  );
}

function CancelledRegistrationNotice() {
  return (
    <>
      <h2 className="mt-3 text-xl leading-7 font-semibold">Registration Canceled</h2>
      <p className="text-base leading-6 text-secondary">
        You are no longer on the guest list. Changed your mind? You can register again.
      </p>

      <RegisterAgainButton />
    </>
  );
}

function ShareArrowIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3.5"
    >
      <path d="M13 4l9 8-9 8v-5c-5 0-8.5 1.5-11 5 1-7 4.5-11 11-11V4z" />
    </svg>
  );
}
