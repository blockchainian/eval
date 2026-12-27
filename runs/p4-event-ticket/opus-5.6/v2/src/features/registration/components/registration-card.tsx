import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/components/invite-friend-dialog';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import { RestoreRegistrationButton } from '@/features/registration/components/restore-registration-button';
import { TicketDialog } from '@/features/registration/components/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

export function RegistrationCard({ registration, ticket, startsInLabel }: RegistrationCardProps) {
  return (
    <section
      aria-label="Registration"
      className="mt-6 rounded-xl bg-card p-[19px] shadow-[0_1px_4px_rgba(19,21,23,0.1)]"
    >
      <div className="flex items-start justify-between gap-4">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className="rounded-full"
        />

        <p className="rounded-full bg-[#f0f2f3] px-2 text-[13px] leading-[25px] text-secondary">
          Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
        </p>
      </div>

      {registration.status === 'cancelled' ? (
        <CancelledRegistration eventTitle={ticket.eventTitle} eventSlug={ticket.eventSlug} />
      ) : (
        <ConfirmedRegistration registration={registration} ticket={ticket} />
      )}
    </section>
  );
}

function CancelledRegistration({ eventTitle, eventSlug }: Pick<EventTicket, 'eventTitle' | 'eventSlug'>) {
  return (
    <>
      <h2 className="mt-[11px] text-[22px] leading-7 font-semibold tracking-tight">
        Registration Cancelled
      </h2>
      <p className="mt-0.5 mb-4 leading-6 text-secondary">
        You are no longer registered for {eventTitle}.
      </p>

      <RestoreRegistrationButton eventSlug={eventSlug} />
    </>
  );
}

function ConfirmedRegistration({
  registration,
  ticket,
}: Pick<RegistrationCardProps, 'registration' | 'ticket'>) {
  return (
    <>
      <h2 className="mt-[11px] text-[22px] leading-7 font-semibold tracking-tight">
        You’re In
      </h2>
      <ConfirmationMessage
        message={registration.confirmationMessage}
        attendeeEmail={registration.attendeeEmail}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href="/api/calendar" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          <CalendarPlus aria-hidden="true" className="size-4" />
          Add to Calendar
        </a>

        <TicketDialog
          eventTitle={ticket.eventTitle}
          attendeeName={ticket.attendeeName}
          attendeeEmail={ticket.attendeeEmail}
          qrCodeImageUrl={ticket.qrCodeImageUrl}
        />

        {/* The API exposes no wallet pass, so the control stays unavailable. */}
        <Button
          variant="secondary"
          size="icon-sm"
          disabled
          aria-label="Add to Apple Wallet"
          className="disabled:opacity-100"
        >
          <Image src="/images/apple-wallet.svg" alt="" width={16} height={13} />
        </Button>

        <InviteFriendDialog />
      </div>

      <p className="mt-3 text-sm leading-[21px] text-secondary">
        No longer able to attend? Notify the host by{' '}
        <CancelRegistrationDialog eventTitle={ticket.eventTitle} eventSlug={ticket.eventSlug} />.
      </p>

      <ReminderDialog
        title={registration.readiness.title}
        summary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel}
      />
    </>
  );
}

interface ConfirmationMessageProps {
  message: string;
  attendeeEmail: string;
}

function ConfirmationMessage({ message, attendeeEmail }: ConfirmationMessageProps) {
  const emailIndex = message.indexOf(attendeeEmail);
  const hasEmail = emailIndex !== -1;

  return (
    <p className="mt-0.5 leading-6 [overflow-wrap:anywhere] text-secondary">
      {hasEmail ? (
        <>
          {message.slice(0, emailIndex)}
          <strong className="font-medium">{attendeeEmail}</strong>
          {message.slice(emailIndex + attendeeEmail.length)}
        </>
      ) : (
        message
      )}
    </p>
  );
}
