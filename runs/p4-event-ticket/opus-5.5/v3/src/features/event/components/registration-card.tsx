import { CalendarPlus, Share } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { inviteFriendAction } from '@/features/event/actions';
import { CancelRegistrationDialog } from '@/features/event/components/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/event/components/register-again-button';
import { ReminderChannelDialog } from '@/features/event/components/reminder-channel-dialog';
import { TextEntryDialog } from '@/features/event/components/text-entry-dialog';
import { TicketPassDialog } from '@/features/event/components/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  startsInLabel: string;
  ticket: EventTicket;
}

const iconButtonClassName = cn(
  buttonVariants({ variant: 'secondary', size: 'icon' }),
  'text-ink-secondary hover:text-ink max-md:size-11',
);

const textButtonClassName = cn(
  buttonVariants({ variant: 'secondary' }),
  'text-ink [&_svg]:text-ink-secondary max-md:h-11',
);

export function RegistrationCard({ registration, startsInLabel, ticket }: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-2xl border border-line bg-card"
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full object-cover"
          />
          <p className="rounded-full bg-accent-countdown/10 px-3 py-1 text-xs text-countdown-ink tabular-nums">
            Starting in <span className="font-semibold">{startsInLabel}</span>
          </p>
        </div>

        {isGoing ? (
          <GoingContent registration={registration} ticket={ticket} />
        ) : (
          <CancelledContent />
        )}
      </div>

      <div className="border-t border-line">
        <ReminderChannelDialog
          title={registration.readiness.title}
          summary={registration.readiness.summary}
          channel={registration.readiness.reminderChannel}
        />
      </div>
    </section>
  );
}

function GoingContent({
  registration,
  ticket,
}: {
  registration: EventRegistration;
  ticket: EventTicket;
}) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 id="registration-heading" className="text-xl font-bold tracking-tight text-ink">
          You&apos;re In
        </h2>
        <p className="text-sm text-ink-secondary">
          <EmphasizedEmail
            message={registration.confirmationMessage}
            email={registration.attendeeEmail}
          />
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <a href="/api/calendar" className={textButtonClassName}>
            <CalendarPlus className="size-4" aria-hidden />
            Add to Calendar
          </a>
          <TicketPassDialog
            eventTitle={ticket.eventTitle}
            attendeeName={ticket.attendeeName}
            attendeeEmail={ticket.attendeeEmail}
            qrCodeImageUrl={ticket.qrCodeImageUrl}
            triggerClassName={iconButtonClassName}
          />
          <button type="button" aria-label="Add to Apple Wallet" className={iconButtonClassName}>
            <Image
              src="/images/apple-wallet.svg"
              alt=""
              width={20}
              height={17}
              className="h-[17px] w-5"
            />
          </button>
        </div>
        <TextEntryDialog
          trigger={
            <>
              <Share className="size-4" aria-hidden />
              Invite a Friend
            </>
          }
          triggerClassName={textButtonClassName}
          title="Invite a Friend"
          description="We'll email them a link to this event."
          fieldLabel="Friend's email"
          fieldType="email"
          placeholder="friend@example.com"
          submitLabel="Send Invite"
          successMessage="Invitation sent. Thanks for spreading the word!"
          action={inviteFriendAction}
        />
      </div>

      <p className="text-sm text-ink-secondary">
        No longer able to attend? Notify the host by <CancelRegistrationDialog />.
      </p>
    </>
  );
}

function CancelledContent() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 id="registration-heading" className="text-xl font-bold tracking-tight text-ink">
          Registration Canceled
        </h2>
        <p className="text-sm text-ink-secondary">
          You&apos;re no longer on the guest list and the host has been notified. Changed your
          mind? You can register again.
        </p>
      </div>
      <RegisterAgainButton />
    </>
  );
}

function EmphasizedEmail({ message, email }: { message: string; email: string }) {
  const index = email ? message.indexOf(email) : -1;
  if (index === -1) {
    return message;
  }

  return (
    <>
      {message.slice(0, index)}
      <span className="font-medium text-ink">{email}</span>
      {message.slice(index + email.length)}
    </>
  );
}
