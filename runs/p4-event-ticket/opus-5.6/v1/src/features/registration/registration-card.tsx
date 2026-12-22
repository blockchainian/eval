import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/invite-friend-dialog';
import { RegisterAgainButton } from '@/features/registration/register-again-button';
import { RegistrationStatusHeading } from '@/features/registration/registration-status-heading';
import { ReminderDialog } from '@/features/registration/reminder-dialog';
import type { EventRegistration } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventSlug: string;
  registration: EventRegistration;
  startsInLabel: string;
  ticketPassDialog: ReactNode;
}

export function RegistrationCard({
  eventSlug,
  registration,
  startsInLabel,
  ticketPassDialog,
}: RegistrationCardProps) {
  return (
    <section
      aria-labelledby="registration-heading"
      className="overflow-hidden rounded-2xl border border-hairline bg-card"
    >
      <div className="p-4 max-md:pb-5 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full"
          />

          <p className="rounded-full border border-hairline bg-elevated px-3 py-1 text-sm text-ink-muted tabular-nums">
            Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
          </p>
        </div>

        <RegistrationStatusHeading status={registration.status} />

        {registration.status === 'going' ? (
          <GoingRegistration
            eventSlug={eventSlug}
            registration={registration}
            ticketPassDialog={ticketPassDialog}
          />
        ) : (
          <CanceledRegistration eventSlug={eventSlug} />
        )}
      </div>

      <ReminderDialog
        eventSlug={eventSlug}
        readinessTitle={registration.readiness.title}
        readinessSummary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel}
      />
    </section>
  );
}

function GoingRegistration({
  eventSlug,
  registration,
  ticketPassDialog,
}: Omit<RegistrationCardProps, 'startsInLabel'>) {
  return (
    <>
      <ConfirmationMessage
        confirmationMessage={registration.confirmationMessage}
        attendeeEmail={registration.attendeeEmail}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* Plain link: the browser downloads the file served by the route handler. */}
        <a
          href="/api/calendar"
          className={cn(buttonVariants({ variant: 'secondary' }), 'max-md:flex-1')}
        >
          <CalendarPlus aria-hidden className="size-4" />
          Add to Calendar
        </a>

        {ticketPassDialog}

        <Button variant="secondary" size="icon" aria-label="Apple Wallet" title="Apple Wallet">
          <Image src="/images/apple-wallet.svg" alt="" width={20} height={17} unoptimized />
        </Button>

        <InviteFriendDialog eventSlug={eventSlug} invitedEmails={registration.invitedEmails} />
      </div>

      <p className="mt-5 text-sm leading-relaxed text-ink-muted">
        No longer able to attend? Notify the host by{' '}
        <CancelRegistrationDialog eventSlug={eventSlug} />.
      </p>
    </>
  );
}

function CanceledRegistration({ eventSlug }: { eventSlug: string }) {
  return (
    <>
      <p className="mt-1 text-ink-muted">
        You are no longer attending, and your ticket is not valid. You can register again if your
        plans change.
      </p>
      <RegisterAgainButton eventSlug={eventSlug} />
    </>
  );
}

function ConfirmationMessage({
  confirmationMessage,
  attendeeEmail,
}: Pick<EventRegistration, 'confirmationMessage' | 'attendeeEmail'>) {
  const [textBeforeEmail, ...textAfterEmail] = confirmationMessage.split(attendeeEmail);
  const mentionsEmail = textAfterEmail.length > 0;

  return (
    <p className="mt-1 text-ink-muted wrap-anywhere">
      {textBeforeEmail}
      {mentionsEmail && <span className="font-medium text-ink">{attendeeEmail}</span>}
      {textAfterEmail.join(attendeeEmail)}
    </p>
  );
}
