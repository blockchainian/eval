import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/components/invite-friend-dialog';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { ReminderDialog } from '@/features/registration/components/reminder-dialog';
import { REGISTRATION_HEADING_ID } from '@/features/registration/registration-heading';
import type { EventRegistration } from '@/types/event';

interface RegistrationCardProps {
  registration: EventRegistration;
  startsInLabel: string;
  ticketDialog: ReactNode;
}

type ConfirmationMessageProps = Pick<EventRegistration, 'confirmationMessage' | 'attendeeEmail'>;

function ConfirmationMessage({ confirmationMessage, attendeeEmail }: ConfirmationMessageProps) {
  const emailStart = confirmationMessage.indexOf(attendeeEmail);

  if (emailStart === -1) {
    return confirmationMessage;
  }

  return (
    <>
      {confirmationMessage.slice(0, emailStart)}
      <span className="font-medium text-primary">{attendeeEmail}</span>
      {confirmationMessage.slice(emailStart + attendeeEmail.length)}
    </>
  );
}

function GoingActions({ ticketDialog }: { ticketDialog: ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <a href="/api/calendar" download className={buttonVariants({ variant: 'secondary' })}>
          <CalendarPlus className="size-4" aria-hidden="true" />
          Add to Calendar
        </a>
        {ticketDialog}
        <Button variant="secondary" size="icon" aria-label="Add to Apple Wallet">
          <Image src="/images/apple-wallet.svg" alt="" width={20} height={17} />
        </Button>
        <InviteFriendDialog />
      </div>

      <p className="mt-4 text-sm leading-5 text-secondary">
        No longer able to attend? Notify the host by <CancelRegistrationDialog />.
      </p>
    </>
  );
}

export function RegistrationCard({
  registration,
  startsInLabel,
  ticketDialog,
}: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section aria-label="Registration" className="rounded-2xl border border-subtle bg-card">
      <div className="p-4 max-md:pb-6">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full object-cover"
          />
          <p className="rounded-full border border-subtle bg-elevated px-3 py-1 text-sm text-secondary tabular-nums">
            Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
          </p>
        </div>

        <div aria-live="polite" className="mt-3 mb-4">
          <h2
            id={REGISTRATION_HEADING_ID}
            tabIndex={-1}
            className="text-xl font-semibold tracking-tight outline-none"
          >
            {isGoing ? "You're In" : 'Registration Canceled'}
          </h2>
          <p className="mt-0.5 text-sm leading-relaxed text-secondary [overflow-wrap:anywhere]">
            {isGoing ? (
              <ConfirmationMessage
                confirmationMessage={registration.confirmationMessage}
                attendeeEmail={registration.attendeeEmail}
              />
            ) : (
              'You are no longer attending and your ticket is not valid. Changed your mind? You can register again.'
            )}
          </p>
        </div>

        {isGoing ? <GoingActions ticketDialog={ticketDialog} /> : <RegisterAgainButton />}
      </div>

      <ReminderDialog
        title={registration.readiness.title}
        summary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel}
      />
    </section>
  );
}
