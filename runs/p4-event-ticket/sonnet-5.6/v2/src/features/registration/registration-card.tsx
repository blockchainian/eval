import { CalendarPlus, Forward } from 'lucide-react';
import Image from 'next/image';
import { TextSubmissionDialog } from '@/components/text-submission-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';
import { CancelRegistrationDialog } from './cancel-registration-dialog';
import { inviteFriend } from './registration-actions';
import { ReminderChannelDialog } from './reminder-channel-dialog';
import { RestoreRegistrationButton } from './restore-registration-button';
import { TicketDialog } from './ticket-dialog';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

const registrationActionClassName = cn(
  buttonVariants({ variant: 'secondary' }),
  'h-[30px] gap-1.5 bg-control px-[11px] py-0 text-secondary hover:text-primary max-md:h-11',
);
const registrationIconActionClassName = cn(
  registrationActionClassName,
  'w-[30px] px-0 max-md:w-11',
);

export function RegistrationCard({ registration, ticket, startsInLabel }: RegistrationCardProps) {
  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-xl bg-card shadow-[0_1px_4px_rgba(19,21,23,0.1)]"
    >
      <div className="px-[19px] pt-[19px] pb-[15px]">
        <div className="mb-3 flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={40}
            height={40}
            className="size-10 rounded-full object-cover"
          />
          <p className="rounded-full bg-canvas px-[9px] py-[3px] text-[13px] leading-5 text-secondary">
            Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
          </p>
        </div>

        {registration.status === 'cancelled' ? (
          <CancelledRegistration eventSlug={ticket.eventSlug} />
        ) : (
          <ConfirmedRegistration registration={registration} ticket={ticket} />
        )}
      </div>

      {registration.status === 'going' && (
        <div className="mx-[17px] border-t border-hairline">
          <ReminderChannelDialog
            eventSlug={ticket.eventSlug}
            readinessTitle={registration.readiness.title}
            readinessSummary={registration.readiness.summary}
            reminderChannel={registration.readiness.reminderChannel}
          />
        </div>
      )}
    </section>
  );
}

function ConfirmedRegistration({
  registration,
  ticket,
}: Pick<RegistrationCardProps, 'registration' | 'ticket'>) {
  const { attendeeEmail, confirmationMessage } = registration;
  const [messageBeforeEmail, messageAfterEmail] = confirmationMessage.split(attendeeEmail);

  return (
    <>
      <RegistrationHeading>You’re In</RegistrationHeading>
      <p className="mt-0.5 leading-6 tracking-[-0.011em] wrap-anywhere lg:-mr-2.5 text-secondary">
        {messageBeforeEmail}
        {messageAfterEmail !== undefined && (
          <>
            <strong className="font-medium">{attendeeEmail}</strong>
            {messageAfterEmail}
          </>
        )}
      </p>

      {/* Ticket and sharing actions */}
      <div className="mt-[15px] flex flex-wrap gap-2">
        <a href="/api/calendar" className={registrationActionClassName}>
          <CalendarPlus aria-hidden className="size-3.5" />
          Add to Calendar
        </a>

        <TicketDialog
          triggerClassName={registrationIconActionClassName}
          eventTitle={ticket.eventTitle}
          attendeeName={ticket.attendeeName}
          attendeeEmail={ticket.attendeeEmail}
          qrCodeImageUrl={ticket.qrCodeImageUrl}
        />

        <Button aria-label="Add to Apple Wallet" className={registrationIconActionClassName}>
          <Image src="/images/apple-wallet.svg" alt="" width={18} height={15} />
        </Button>

        <TextSubmissionDialog
          triggerClassName={cn(registrationActionClassName, 'max-sm:w-full sm:ml-auto')}
          triggerContent={
            <>
              <Forward aria-hidden className="size-3.5" />
              Invite a Friend
            </>
          }
          title="Invite a Friend"
          description="Send a friend an invitation to this event."
          fieldLabel="Friend's email"
          fieldType="email"
          submitLabel="Send invite"
          successMessage="Invitation sent."
          submitAction={inviteFriend.bind(null, ticket.eventSlug)}
        />
      </div>

      <p className="mt-3 text-sm leading-[21px] text-secondary">
        No longer able to attend? Notify the host by{' '}
        <span className="whitespace-nowrap">
          <CancelRegistrationDialog eventSlug={ticket.eventSlug} />.
        </span>
      </p>
    </>
  );
}

function CancelledRegistration({ eventSlug }: { eventSlug: string }) {
  return (
    <>
      <RegistrationHeading>Registration Cancelled</RegistrationHeading>
      <p className="mt-0.5 mb-[15px] leading-6 text-secondary">
        You are no longer attending this event. Changed your mind? You can register again.
      </p>

      <RestoreRegistrationButton eventSlug={eventSlug} />
    </>
  );
}

function RegistrationHeading({ children }: { children: string }) {
  return (
    <h2
      id="registration-heading"
      className="text-[22px] leading-7 font-semibold tracking-tight text-primary"
    >
      {children}
    </h2>
  );
}
