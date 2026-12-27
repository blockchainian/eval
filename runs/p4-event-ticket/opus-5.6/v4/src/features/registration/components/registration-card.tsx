import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/components/invite-friend-dialog';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import { TicketDialog } from '@/features/registration/components/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

interface RegistrationCardProps {
  registration: EventRegistration;
  startsInLabel: string;
  ticket: EventTicket;
}

export function RegistrationCard({
  registration,
  startsInLabel,
  ticket,
}: RegistrationCardProps) {
  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-2xl border border-[#ecedef] bg-card shadow-[0_1px_4px_rgb(19_21_23/0.06)]"
    >
      {registration.status === 'cancelled' ? (
        <CancelledRegistration registration={registration} />
      ) : (
        <ConfirmedRegistration
          registration={registration}
          startsInLabel={startsInLabel}
          ticket={ticket}
        />
      )}
    </section>
  );
}

function ConfirmedRegistration({
  registration,
  startsInLabel,
  ticket,
}: RegistrationCardProps) {
  const { attendeeEmail, confirmationMessage, readiness } = registration;

  return (
    <>
      <div className="px-[18px] pt-[18px] pb-4">
        <div className="flex items-start justify-between">
          <AttendeeAvatar registration={registration} />
          <p className="rounded-full bg-control px-[9px] py-[2.5px] text-[13px] leading-5 tracking-normal text-secondary">
            Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
          </p>
        </div>

        <h2
          id="registration-heading"
          className="mt-[11px] text-[22px] leading-7 font-semibold tracking-[-0.03em]"
        >
          You’re In
        </h2>
        <ConfirmationMessage message={confirmationMessage} attendeeEmail={attendeeEmail} />

        <div className="mt-[15px] flex flex-wrap items-center gap-2">
          <a
            href="/api/calendar"
            className={buttonVariants({ variant: 'secondary', size: 'action' })}
          >
            <CalendarPlus aria-hidden className="size-4" />
            Add to Calendar
          </a>
          <TicketDialog ticket={ticket} />
          <AppleWalletButton />
          <div className="md:ml-auto">
            <InviteFriendDialog invitedEmails={registration.invitedEmails} />
          </div>
        </div>

        <p className="mt-[13px] text-sm text-secondary">
          No longer able to attend? Notify the host by <CancelRegistrationDialog />.
        </p>
      </div>

      <ReminderDialog
        title={readiness.title}
        summary={readiness.summary}
        reminderChannel={readiness.reminderChannel}
      />
    </>
  );
}

function CancelledRegistration({ registration }: { registration: EventRegistration }) {
  return (
    <div className="p-[18px]">
      <AttendeeAvatar registration={registration} />
      <h2
        id="registration-heading"
        className="mt-[11px] text-[22px] leading-7 font-semibold tracking-[-0.03em]"
      >
        You’re Not Going
      </h2>
      <p className="mt-[3px] mb-[15px] text-secondary">
        Your registration has been cancelled. Changed your mind? You can register again.
      </p>
      <RegisterAgainButton />
    </div>
  );
}

function AttendeeAvatar({ registration }: { registration: EventRegistration }) {
  return (
    <Image
      src={registration.attendeeAvatarUrl}
      alt={registration.attendeeName}
      width={40}
      height={40}
      className="size-10 rounded-full"
    />
  );
}

/** Emphasizes the attendee's email wherever the API message mentions it. */
function ConfirmationMessage({
  message,
  attendeeEmail,
}: {
  message: string;
  attendeeEmail: string;
}) {
  const [textBeforeEmail, ...textAfterEmail] = message.split(attendeeEmail);

  return (
    <p className="mt-[3px] wrap-anywhere text-secondary">
      {textBeforeEmail}
      {textAfterEmail.map((text, index) => (
        <span key={index}>
          <span className="font-medium">{attendeeEmail}</span>
          {text}
        </span>
      ))}
    </p>
  );
}

/** Stays disabled because the API does not issue Apple Wallet passes. */
function AppleWalletButton() {
  return (
    <Button
      variant="secondary"
      size="actionIcon"
      disabled
      aria-label="Add to Apple Wallet (unavailable)"
      className="disabled:opacity-100"
    >
      <Image src="/images/apple-wallet.svg" alt="" width={17} height={14} unoptimized />
    </Button>
  );
}
