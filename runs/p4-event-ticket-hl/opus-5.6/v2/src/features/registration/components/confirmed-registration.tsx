import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/components/invite-friend-dialog';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import type { EventRegistration } from '@/types/event';

interface ConfirmedRegistrationProps {
  eventSlug: string;
  registration: EventRegistration;
  ticketPass: ReactNode;
}

export function ConfirmedRegistration({
  eventSlug,
  registration,
  ticketPass,
}: ConfirmedRegistrationProps) {
  return (
    <>
      <ConfirmationMessage
        message={registration.confirmationMessage}
        attendeeEmail={registration.attendeeEmail}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href="/api/calendar" className={buttonVariants({ variant: 'secondary' })}>
          <CalendarPlus aria-hidden="true" className="size-4" />
          Add to Calendar
        </a>
        {ticketPass}
        {/* The API offers no wallet pass yet, so the control is shown but inactive. */}
        <Button
          variant="secondary"
          size="icon"
          disabled
          aria-label="Add to Apple Wallet (unavailable)"
          className="disabled:opacity-100"
        >
          <Image src="/images/apple-wallet.svg" alt="" width={16} height={13} unoptimized />
        </Button>
        <InviteFriendDialog eventSlug={eventSlug} />
      </div>

      <p className="mt-3 text-sm leading-[21px] max-md:mt-5 text-secondary">
        No longer able to attend? Notify the host by{' '}
        <CancelRegistrationDialog eventSlug={eventSlug} />.
      </p>

      <ReminderDialog
        eventSlug={eventSlug}
        readinessTitle={registration.readiness.title}
        readinessSummary={registration.readiness.summary}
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
  const [textBeforeEmail, ...textAfterEmail] = message.split(attendeeEmail);

  return (
    <p className="leading-6 break-words text-secondary">
      {textBeforeEmail}
      {textAfterEmail.length > 0 ? (
        <>
          <span className="font-medium">{attendeeEmail}</span>
          {textAfterEmail.join(attendeeEmail)}
        </>
      ) : null}
    </p>
  );
}
