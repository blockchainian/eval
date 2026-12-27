import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { TextSubmissionDialog } from '@/components/text-submission-dialog';
import { buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { RegisterAgainButton } from '@/features/registration/register-again-button';
import { inviteFriend } from '@/features/registration/registration-actions';
import { ReminderChannelDialog } from '@/features/registration/reminder-channel-dialog';
import { TicketPassDialog } from '@/features/registration/ticket-pass-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

const actionClassName = cn(
  buttonVariants({ variant: 'secondary' }),
  'h-[30px] gap-1.5 bg-(--surface-control) px-4 text-(--text-secondary) max-md:h-11',
);

const iconActionClassName = cn(actionClassName, 'w-[30px] px-0 max-md:w-11');

export function RegistrationCard({ registration, ticket, startsInLabel }: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-label="Your registration"
      className="rounded-2xl border border-(--border-subtle) bg-(--surface-card) shadow-sm"
    >
      {/* Attendee and countdown */}
      <div className="flex items-start justify-between gap-3 px-[18px] pt-[18px]">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className="size-10 rounded-full"
        />
        <p className="rounded-full bg-(--surface-canvas) px-3 text-sm leading-6 text-(--text-tertiary)">
          Starting in <span className="font-medium text-(--accent-countdown)">{startsInLabel}</span>
        </p>
      </div>

      {isGoing ? (
        <>
          {/* Confirmation and ticket actions */}
          <div className="px-[18px] pt-[11px] pb-4">
            <h2 className="text-[22px] leading-7 font-semibold tracking-tight">You’re In</h2>
            <ConfirmationMessage
              message={registration.confirmationMessage}
              attendeeEmail={registration.attendeeEmail}
            />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a href="/api/calendar" className={actionClassName}>
                <CalendarPlus className="size-4" aria-hidden />
                Add to Calendar
              </a>
              <TicketPassDialog
                triggerClassName={iconActionClassName}
                eventTitle={ticket.eventTitle}
                attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail}
                qrCodeImageUrl={ticket.qrCodeImageUrl}
              />
              <button type="button" aria-label="Add to Apple Wallet" className={iconActionClassName}>
                <Image src="/images/apple-wallet.svg" alt="" width={16} height={16} />
              </button>
              <div className="ml-auto">
                <TextSubmissionDialog
                  triggerContent={
                    <>
                      <Forward className="size-4" aria-hidden />
                      Invite a Friend
                    </>
                  }
                  triggerClassName={actionClassName}
                  title="Invite a Friend"
                  description="Send an invitation to this event by email."
                  fieldLabel="Friend's email"
                  fieldType="email"
                  submitLabel="Send Invite"
                  successMessage="Invitation sent."
                  submitText={inviteFriend}
                />
              </div>
            </div>

            <p className="mt-3 text-sm leading-5 text-(--text-secondary)">
              No longer able to attend? Notify the host by <CancelRegistrationDialog />.
            </p>
          </div>

          {/* Event readiness */}
          <div className="mx-4 border-t border-(--border-subtle)">
            <ReminderChannelDialog
              readinessTitle={registration.readiness.title}
              readinessSummary={registration.readiness.summary}
              reminderChannel={registration.readiness.reminderChannel}
            />
          </div>
        </>
      ) : (
        <div className="px-[18px] pt-[11px] pb-[18px]">
          <h2 className="text-[22px] leading-7 font-semibold tracking-tight">
            Registration Cancelled
          </h2>
          <p className="mt-0.5 mb-4 text-base text-(--text-secondary)">
            You are no longer on the guest list. Changed your mind?
          </p>
          <RegisterAgainButton />
        </div>
      )}
    </section>
  );
}

function ConfirmationMessage({
  message,
  attendeeEmail,
}: {
  message: string;
  attendeeEmail: string;
}) {
  const [leadingText, ...trailingTexts] = message.split(attendeeEmail);

  return (
    <p className="mt-0.5 text-base leading-6 break-words text-(--text-secondary)">
      {leadingText}
      {trailingTexts.length > 0 && (
        <>
          <span className="font-semibold">{attendeeEmail}</span>
          {trailingTexts.join(attendeeEmail)}
        </>
      )}
    </p>
  );
}
