import Image from 'next/image';
import { CancelledRegistration } from '@/features/registration/components/cancelled-registration';
import { ConfirmedRegistration } from '@/features/registration/components/confirmed-registration';
import type { EventRegistration, EventTicket } from '@/types/event';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

export function RegistrationCard({ registration, ticket, startsInLabel }: RegistrationCardProps) {
  const isCancelled = registration.status === 'cancelled';

  return (
    <section
      aria-label="Registration"
      className="mt-6 rounded-xl bg-[var(--surface-card)] px-[19px] pt-[19px] shadow-[0_1px_4px_rgb(19_21_23/0.12)]"
    >
      <div className="flex items-start justify-between gap-3">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className="rounded-full"
        />

        {!isCancelled && (
          <p className="rounded-full bg-[#f1f3f4] px-[9px] text-sm leading-[26px] text-[var(--text-secondary)]">
            Starting in{' '}
            <span className="font-medium text-[var(--accent-countdown)]">{startsInLabel}</span>
          </p>
        )}
      </div>

      {isCancelled ? (
        <CancelledRegistration />
      ) : (
        <ConfirmedRegistration registration={registration} ticket={ticket} />
      )}
    </section>
  );
}
