import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { AppleWalletDialog } from '@/features/registration/components/apple-wallet-dialog';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/components/invite-friend-dialog';
import { ReminderChannelDialog } from '@/features/registration/components/reminder-channel-dialog';
import { TicketQrDialog } from '@/features/registration/components/ticket-qr-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

interface ConfirmedRegistrationProps {
  eventSlug: string;
  registration: EventRegistration;
  ticket: EventTicket;
}

export function ConfirmedRegistration({
  eventSlug,
  registration,
  ticket,
}: ConfirmedRegistrationProps) {
  const { attendeeEmail, confirmationMessage, readiness, invitedEmails } = registration;

  return (
    <>
      <ConfirmationMessage
        confirmationMessage={confirmationMessage}
        attendeeEmail={attendeeEmail}
      />

      {/* Ticket controls */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* A plain anchor, because the calendar is a Route Handler download. */}
        <a
          href="/api/calendar"
          download
          className={buttonVariants({ variant: 'soft', size: 'responsive' })}
        >
          <CalendarPlus aria-hidden className="size-4" />
          Add to Calendar
        </a>
        <TicketQrDialog
          eventTitle={ticket.eventTitle}
          attendeeName={ticket.attendeeName}
          attendeeEmail={ticket.attendeeEmail}
          qrCodeImageUrl={ticket.qrCodeImageUrl}
        />
        <AppleWalletDialog />
        <InviteFriendDialog eventSlug={eventSlug} invitedEmails={invitedEmails} />
      </div>

      <p className="mt-2 text-sm/[21px] text-secondary lg:mt-3">
        No longer able to attend? Notify the host by{' '}
        <CancelRegistrationDialog eventSlug={eventSlug} />.
      </p>

      <ReminderChannelDialog
        eventSlug={eventSlug}
        readinessTitle={readiness.title}
        readinessSummary={readiness.summary}
        reminderChannel={readiness.reminderChannel}
      />
    </>
  );
}

interface ConfirmationMessageProps {
  confirmationMessage: string;
  attendeeEmail: string;
}

/** Emphasizes the attendee email wherever the API copy mentions it. */
function ConfirmationMessage({ confirmationMessage, attendeeEmail }: ConfirmationMessageProps) {
  const [textBeforeEmail, ...textAfterEmail] = confirmationMessage.split(attendeeEmail);

  return (
    <p className="mt-1 text-base/6 break-words text-secondary">
      {textBeforeEmail}
      {textAfterEmail.length > 0 && <strong className="font-medium">{attendeeEmail}</strong>}
      {textAfterEmail.join(attendeeEmail)}
    </p>
  );
}
