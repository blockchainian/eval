import { CalendarPlus, Share } from 'lucide-react';
import Image from 'next/image';
import { TextFormDialog } from '@/components/text-form-dialog';
import { buttonVariants } from '@/components/ui/button';
import { inviteFriend } from '@/features/registration/actions';
import { CancelRegistrationDialog } from '@/features/registration/components/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/registration/components/register-again-button';
import { ReminderSettingsDialog } from '@/features/registration/components/reminder-settings-dialog';
import { TicketPassDialog } from '@/features/registration/components/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  startsInLabel: string;
  ticket: EventTicket;
}

export function RegistrationCard({ registration, startsInLabel, ticket }: RegistrationCardProps) {
  const { readiness } = registration;

  return (
    <section
      aria-labelledby="registration-heading"
      className="overflow-hidden rounded-2xl border border-hairline bg-card"
    >
      <div className="p-4 md:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full object-cover ring-1 ring-black/5"
          />
          <p className="rounded-full bg-countdown-soft px-3 py-1 text-sm text-ink-secondary">
            Starting in{' '}
            <span className="font-semibold text-countdown tabular-nums">{startsInLabel}</span>
          </p>
        </div>

        {registration.status === 'going' ? (
          <GoingContent registration={registration} ticket={ticket} />
        ) : (
          <CancelledContent />
        )}
      </div>

      <ReminderSettingsDialog
        title={readiness.title}
        summary={readiness.summary}
        reminderChannel={readiness.reminderChannel}
        attendeeEmail={registration.attendeeEmail}
      />
    </section>
  );
}

function GoingContent({
  registration,
  ticket,
}: Pick<RegistrationCardProps, 'registration' | 'ticket'>) {
  return (
    <>
      <h2 id="registration-heading" className="text-2xl font-bold tracking-tight text-ink">
        You&apos;re In
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
        <EmphasizedEmail
          message={registration.confirmationMessage}
          email={registration.attendeeEmail}
        />
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/calendar"
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'rounded-full bg-control text-ink hover:bg-neutral-200',
            )}
          >
            <CalendarPlus className="size-4" aria-hidden />
            Add to Calendar
          </a>
          <TicketPassDialog
            eventTitle={ticket.eventTitle}
            attendeeName={ticket.attendeeName}
            attendeeEmail={ticket.attendeeEmail}
            qrCodeImageUrl={ticket.qrCodeImageUrl}
          />
        </div>
        <div className="ml-auto">
          <TextFormDialog
            trigger={
              <>
                <Share className="size-4" aria-hidden />
                Invite a Friend
              </>
            }
            triggerClassName={cn(
              buttonVariants({ variant: 'secondary' }),
              'rounded-full bg-control text-ink hover:bg-neutral-200',
            )}
            title="Invite a Friend"
            description="We'll email them a link to this event."
            fieldLabel="Friend's email"
            fieldType="email"
            placeholder="friend@example.com"
            submitLabel="Send Invite"
            successMessage="Invite sent. We emailed your friend a link to the event."
            action={inviteFriend}
          />
        </div>
      </div>

      <p className="mt-4 text-sm text-ink-secondary">
        No longer able to attend? Notify the host by <CancelRegistrationDialog />.
      </p>
    </>
  );
}

function CancelledContent() {
  return (
    <>
      <h2 id="registration-heading" className="text-2xl font-bold tracking-tight text-ink">
        Registration Canceled
      </h2>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-ink-secondary">
        You&apos;re no longer on the guest list and your ticket has been released. Changed your
        mind? You can register again while spots are available.
      </p>
      <RegisterAgainButton />
    </>
  );
}

function EmphasizedEmail({ message, email }: { message: string; email: string }) {
  const index = message.indexOf(email);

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
