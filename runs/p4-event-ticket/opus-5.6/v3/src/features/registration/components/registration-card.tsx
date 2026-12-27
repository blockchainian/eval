import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { Button, buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { CancelRegistrationDialog } from './cancel-registration-dialog';
import { InviteFriendDialog } from './invite-friend-dialog';
import { ReminderDialog } from './reminder-dialog';
import { RestoreRegistrationForm } from './restore-registration-form';
import { TicketDialog } from './ticket-dialog';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

export function RegistrationCard({
  registration,
  ticket,
  startsInLabel,
}: RegistrationCardProps) {
  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-2xl bg-card tracking-[-0.019em] px-[19px] pt-[18px] pb-[17px] shadow-[0_1px_4px_rgba(19,21,23,0.12)] ring-1 ring-white/60"
    >
      {registration.status === 'cancelled' ? (
        <CancelledRegistration registration={registration} eventSlug={ticket.eventSlug} />
      ) : (
        <ConfirmedRegistration
          registration={registration}
          ticket={ticket}
          startsInLabel={startsInLabel}
        />
      )}
    </section>
  );
}

function ConfirmedRegistration({
  registration,
  ticket,
  startsInLabel,
}: RegistrationCardProps) {
  const { readiness } = registration;

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <AttendeeAvatar registration={registration} />

        <p className="rounded-full bg-[#eff1f3] px-[9px] py-0.5 text-sm/[21px] text-secondary">
          Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
        </p>
      </div>

      <h2 id="registration-heading" className="mt-3 text-[22px]/7 font-semibold tracking-[-0.04em]">
        You’re In
      </h2>
      <ConfirmationMessage
        message={registration.confirmationMessage}
        attendeeEmail={registration.attendeeEmail}
      />

      <div className="mt-[15px] flex flex-wrap items-center gap-2">
        {/* A plain anchor lets the browser download the file served by the Route Handler. */}
        <a href="/api/calendar" className={buttonVariants({ variant: 'soft', size: 'compact', className: 'gap-1.5' })}>
          <CalendarPlus aria-hidden className="size-4" />
          Add to Calendar
        </a>
        <TicketDialog
          eventTitle={ticket.eventTitle}
          attendeeName={ticket.attendeeName}
          attendeeEmail={ticket.attendeeEmail}
          qrCodeImageUrl={ticket.qrCodeImageUrl}
        />
        <AppleWalletButton />
        <div className="md:ml-auto">
          <InviteFriendDialog />
        </div>
      </div>

      <p className="mt-3 text-sm/[21px] text-secondary">
        No longer able to attend? Notify the host by{' '}
        <span className="whitespace-nowrap">
          <CancelRegistrationDialog eventSlug={ticket.eventSlug} />.
        </span>
      </p>

      <div className="mt-4 border-t border-[#ebebed] pt-4">
        <ReminderDialog
          title={readiness.title}
          summary={readiness.summary}
          reminderChannel={readiness.reminderChannel}
        />
      </div>
    </>
  );
}

function CancelledRegistration({
  registration,
  eventSlug,
}: {
  registration: EventRegistration;
  eventSlug: string;
}) {
  return (
    <>
      <AttendeeAvatar registration={registration} />

      <h2 id="registration-heading" className="mt-3 text-[22px]/7 font-semibold tracking-[-0.04em]">
        Registration Cancelled
      </h2>
      <p className="mt-px text-base text-secondary">
        You’re no longer on the guest list. Changed your mind? You can register again.
      </p>

      <RestoreRegistrationForm eventSlug={eventSlug} />
    </>
  );
}

function AttendeeAvatar({ registration }: { registration: EventRegistration }) {
  return (
    <Image
      src={registration.attendeeAvatarUrl}
      alt={registration.attendeeName}
      width={40}
      height={40}
      className="size-10 rounded-full object-cover"
    />
  );
}

function ConfirmationMessage({
  message,
  attendeeEmail,
}: {
  message: string;
  attendeeEmail: string;
}) {
  const emailStart = message.indexOf(attendeeEmail);
  if (emailStart === -1) {
    return <p className="mt-px text-base text-secondary">{message}</p>;
  }

  return (
    <p className="mt-px text-base wrap-anywhere text-secondary">
      {message.slice(0, emailStart)}
      <strong className="font-medium">{attendeeEmail}</strong>
      {message.slice(emailStart + attendeeEmail.length)}
    </p>
  );
}

/** Disabled because the API issues no Apple Wallet pass. */
function AppleWalletButton() {
  return (
    <Button
      variant="soft"
      size="compact-icon"
      disabled
      aria-label="Add to Apple Wallet (unavailable)"
      className="disabled:opacity-100"
    >
      <Image src="/images/apple-wallet.svg" alt="" width={16} height={16} unoptimized />
    </Button>
  );
}
