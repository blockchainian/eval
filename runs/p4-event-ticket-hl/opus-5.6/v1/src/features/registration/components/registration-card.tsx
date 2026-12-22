import Image from 'next/image';
import { CancelledRegistration } from '@/features/registration/components/cancelled-registration';
import { ConfirmedRegistration } from '@/features/registration/components/confirmed-registration';
import { RegistrationStatusHeading } from '@/features/registration/components/registration-status-heading';
import type { EventRegistration, EventTicket } from '@/types/event';

interface RegistrationCardProps {
  eventSlug: string;
  startsInLabel: string;
  registration: EventRegistration;
  ticket: EventTicket;
}

export function RegistrationCard({
  eventSlug,
  startsInLabel,
  registration,
  ticket,
}: RegistrationCardProps) {
  return (
    <section
      aria-labelledby="registration-heading"
      className="rounded-2xl bg-card p-4 shadow-[0_1px_4px_rgba(19,21,23,0.1)] lg:px-[19px] lg:pt-[19px] lg:pb-[17px]"
    >
      <div className="flex items-start justify-between gap-3">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className="size-10 rounded-full"
        />
        <p className="rounded-full bg-control px-2 text-sm/[26px] text-secondary">
          Starting in <span className="font-medium text-countdown">{startsInLabel}</span>
        </p>
      </div>

      <RegistrationStatusHeading
        id="registration-heading"
        registrationStatus={registration.status}
      />

      {registration.status === 'cancelled' ? (
        <CancelledRegistration eventSlug={eventSlug} />
      ) : (
        <ConfirmedRegistration
          eventSlug={eventSlug}
          registration={registration}
          ticket={ticket}
        />
      )}
    </section>
  );
}
