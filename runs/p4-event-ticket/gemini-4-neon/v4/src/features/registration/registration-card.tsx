import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { CancelRegistrationDialog } from '@/features/registration/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/registration/invite-friend-dialog';
import { ReminderSettingsDialog } from '@/features/registration/reminder-settings-dialog';
import { RestoreRegistrationButton } from '@/features/registration/restore-registration-button';
import type { EventDetail } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  eventSlug: string;
  startsInLabel: string;
  registration: EventDetail['registration'];
  ticketTrigger: ReactNode;
}

function renderConfirmationMessage(message: string, email: string) {
  const emailIndex = message.indexOf(email);
  if (emailIndex === -1) {
    return message;
  }

  const beforeEmail = message.slice(0, emailIndex);
  const afterEmail = message.slice(emailIndex + email.length);

  return (
    <>
      {beforeEmail}
      <span className="font-medium text-[var(--text-primary)]">{email}</span>
      {afterEmail}
    </>
  );
}

export function RegistrationCard({
  eventSlug,
  startsInLabel,
  registration,
  ticketTrigger,
}: RegistrationCardProps) {
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-label="Registration status"
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
    >
      <div className="p-4 sm:p-5">
        {/* Card header: attendee avatar & countdown pill */}
        <div className="flex items-center justify-between gap-3">
          <div className="relative size-[42px] shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--border-subtle)]">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={42}
              height={42}
              sizes="42px"
              className="size-full object-cover"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-[13px] font-medium">
            <span className="text-[var(--text-secondary)]">Starting in</span>
            <span className="font-semibold tabular-nums text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </div>
        </div>

        {/* Status body */}
        {isGoing ? (
          <div className="mt-4">
            <h2 className="text-[22px] leading-tight font-semibold tracking-tight text-[var(--text-primary)]">
              You&apos;re In
            </h2>

            <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {renderConfirmationMessage(
                registration.confirmationMessage,
                registration.attendeeEmail,
              )}
            </p>

            {/* Primary action row */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={cn(
                    buttonVariants({ variant: 'secondary' }),
                    'min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[#e5e3ea] md:min-h-9',
                  )}
                >
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  Add to Calendar
                </a>

                {ticketTrigger}

                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label="Add to Apple Wallet"
                  title="Apple Wallet"
                  className="min-h-11 min-w-11 rounded-lg bg-[var(--surface-control)] hover:bg-[#e5e3ea] md:min-h-9 md:min-w-9 md:size-9"
                >
                  <Image
                    src="/images/apple-wallet.svg"
                    alt=""
                    width={22}
                    height={18}
                    className="h-[18px] w-[22px]"
                  />
                </Button>
              </div>

              <InviteFriendDialog
                eventSlug={eventSlug}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            {/* Cancellation link */}
            <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog eventSlug={eventSlug} />.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <h2 className="text-[22px] leading-tight font-semibold tracking-tight text-[var(--text-primary)]">
              Registration Canceled
            </h2>

            <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              Your registration has been canceled and your spot has been
              released. You can register again anytime if your plans change.
            </p>

            <RestoreRegistrationButton eventSlug={eventSlug} />
          </div>
        )}
      </div>

      {/* Readiness & reminder footer */}
      <div className="border-t border-[var(--border-subtle)]">
        <ReminderSettingsDialog
          eventSlug={eventSlug}
          readiness={registration.readiness}
        />
      </div>
    </section>
  );
}
