import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { InfoDialog } from '@/components/ui/info-dialog';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/components/invite-friend-dialog';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import { TicketQrDialog } from '@/features/registration/components/ticket-qr-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface ConfirmedRegistrationProps {
  registration: EventRegistration;
  ticket: EventTicket;
}

const PASS_BUTTON_CLASS = cn(
  buttonVariants({ variant: 'secondary', size: 'icon' }),
  'size-[30px] cursor-pointer bg-[var(--surface-control)] text-[var(--text-secondary)] max-md:size-11',
);

export function ConfirmedRegistration({ registration, ticket }: ConfirmedRegistrationProps) {
  return (
    <>
      <h2 className="mt-[11px] text-[22px] leading-7 font-semibold tracking-[-0.03em]">You’re In</h2>
      <ConfirmationMessage
        message={registration.confirmationMessage}
        attendeeEmail={registration.attendeeEmail}
      />

      {/* Ticket actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href="/api/calendar"
          download
          className={cn(
            buttonVariants({ variant: 'secondary' }),
            'h-[30px] gap-1.5 bg-[var(--surface-control)] px-[11px] text-[var(--text-secondary)] max-md:h-11',
          )}
        >
          <CalendarPlus aria-hidden="true" className="size-4" />
          Add to Calendar
        </a>
        <TicketQrDialog
          eventTitle={ticket.eventTitle}
          attendeeName={ticket.attendeeName}
          attendeeEmail={ticket.attendeeEmail}
          qrCodeImageUrl={ticket.qrCodeImageUrl}
          triggerClassName={PASS_BUTTON_CLASS}
        />
        <InfoDialog
          title="Apple Wallet"
          description="Apple Wallet passes are not available for this event. Use your QR code at check-in."
          triggerLabel="Add to Apple Wallet"
          triggerClassName={PASS_BUTTON_CLASS}
        >
          <Image src="/images/apple-wallet.svg" alt="" width={16} height={13} unoptimized />
        </InfoDialog>
        <div className="md:ml-auto">
          <InviteFriendDialog invitedEmails={registration.invitedEmails} />
        </div>
      </div>

      <p className="mt-3 text-sm leading-[21px] text-[var(--text-secondary)]">
        No longer able to attend? Notify the host by <CancelRegistrationDialog />.
      </p>

      <ReminderDialog
        title={registration.readiness.title}
        summary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel}
      />
    </>
  );
}

function ConfirmationMessage({
  message,
  attendeeEmail,
}: {
  message: string;
  attendeeEmail: string;
}) {
  const [textBeforeEmail, textAfterEmail] = message.split(attendeeEmail);

  return (
    <p className="mt-0.5 leading-6 text-[var(--text-secondary)] [overflow-wrap:anywhere]">
      {textBeforeEmail}
      {textAfterEmail !== undefined && (
        <>
          <strong className="font-medium">{attendeeEmail}</strong>
          {textAfterEmail}
        </>
      )}
    </p>
  );
}
