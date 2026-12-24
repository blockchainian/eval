import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/components/invite-friend-dialog';
import { TicketDialog } from '@/features/registration/components/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

interface ConfirmedRegistrationProps {
  registration: EventRegistration;
  ticket: EventTicket;
}

export function ConfirmedRegistration({ registration, ticket }: ConfirmedRegistrationProps) {
  return (
    <>
      <h2 className="text-xl font-semibold tracking-tight">{"You're In"}</h2>
      <ConfirmationMessage
        message={registration.confirmationMessage}
        email={registration.attendeeEmail}
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {/* A plain anchor keeps the router from intercepting the file download. */}
          <a href="/api/calendar" className={buttonVariants({ variant: 'secondary' })}>
            <CalendarPlus aria-hidden className="size-4" />
            Add to Calendar
          </a>
          <TicketDialog
            eventTitle={ticket.eventTitle}
            attendeeName={ticket.attendeeName}
            attendeeEmail={ticket.attendeeEmail}
            qrCodeImageUrl={ticket.qrCodeImageUrl}
          />
          <Button variant="secondary" size="icon" aria-label="Add to Apple Wallet">
            <Image src="/images/apple-wallet.svg" alt="" width={20} height={17} />
          </Button>
        </div>

        <InviteFriendDialog invitedEmails={registration.invitedEmails} />
      </div>

      <div className="mt-4 text-sm leading-relaxed text-ink-secondary">
        No longer able to attend? Notify the host by <CancelRegistrationDialog />.
      </div>
    </>
  );
}

function ConfirmationMessage({ message, email }: { message: string; email: string }) {
  const emailStart = message.indexOf(email);
  const hasEmail = email !== '' && emailStart !== -1;

  return (
    <p className="mt-1 text-sm leading-relaxed text-ink-secondary [overflow-wrap:anywhere]">
      {hasEmail ? (
        <>
          {message.slice(0, emailStart)}
          <span className="font-medium text-ink">{email}</span>
          {message.slice(emailStart + email.length)}
        </>
      ) : (
        message
      )}
    </p>
  );
}
