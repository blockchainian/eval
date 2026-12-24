import Image from 'next/image';
import { CancelledRegistration } from '@/features/registration/components/cancelled-registration';
import { ConfirmedRegistration } from '@/features/registration/components/confirmed-registration';
import { ReminderSettings } from '@/features/registration/components/reminder-settings';
import type { EventRegistration, EventTicket } from '@/types/event';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

export function RegistrationCard({
  registration,
  ticket,
  startsInLabel,
}: RegistrationCardProps) {
  return (
    <section
      aria-label="Registration"
      className="overflow-hidden rounded-2xl border border-hairline bg-card"
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={44}
            height={44}
            className="size-11 rounded-full"
          />
          <p className="rounded-full border border-hairline bg-elevated px-2.5 py-1 text-sm text-ink-secondary">
            Starting in{' '}
            <span className="font-medium text-countdown tabular-nums">{startsInLabel}</span>
          </p>
        </div>

        <div aria-live="polite" className="mt-3">
          {registration.status === 'going' ? (
            <ConfirmedRegistration registration={registration} ticket={ticket} />
          ) : (
            <CancelledRegistration />
          )}
        </div>
      </div>

      <ReminderSettings
        title={registration.readiness.title}
        summary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel}
      />
    </section>
  );
}
