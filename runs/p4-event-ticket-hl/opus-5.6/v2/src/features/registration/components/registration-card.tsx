import Image from 'next/image';
import type { ReactNode } from 'react';
import { CancelledRegistration } from '@/features/registration/components/cancelled-registration';
import { ConfirmedRegistration } from '@/features/registration/components/confirmed-registration';
import { RegistrationStatusHeading } from '@/features/registration/components/registration-status-heading';
import type { EventDetail } from '@/types/event';

interface RegistrationCardProps {
  event: Pick<EventDetail, 'slug' | 'title' | 'schedule' | 'registration'>;
  ticketPass: ReactNode;
}

export function RegistrationCard({ event, ticketPass }: RegistrationCardProps) {
  const { registration, schedule } = event;

  return (
    <section
      aria-label="Registration"
      className="mt-[24.5px] rounded-xl border border-white bg-card px-[18px] pt-[18px] pb-[11px] shadow-[0_1px_4px_rgba(19,21,23,0.1)]"
    >
      <div className="flex items-start justify-between gap-4">
        <Image
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
          className="size-10 rounded-full"
        />
        <p className="rounded-full bg-[#f1f3f4] px-2.5 text-[13px] leading-[25px] tracking-[-0.013em] text-secondary">
          Starting in{' '}
          <span className="font-medium text-countdown">{schedule.startsInLabel}</span>
        </p>
      </div>

      <RegistrationStatusHeading status={registration.status} />

      {registration.status === 'cancelled' ? (
        <CancelledRegistration eventSlug={event.slug} eventTitle={event.title} />
      ) : (
        <ConfirmedRegistration
          eventSlug={event.slug}
          registration={registration}
          ticketPass={ticketPass}
        />
      )}
    </section>
  );
}
