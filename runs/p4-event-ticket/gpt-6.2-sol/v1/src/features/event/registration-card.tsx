import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { InviteFriendDialog } from '@/features/event/event-message-dialogs';
import { CancelRegistrationDialog, RegisterAgainButton } from '@/features/event/registration-status';
import { ReminderPreference } from '@/features/event/reminder-preference';
import { TicketPass, WalletPass } from '@/features/event/ticket-pass';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

export function RegistrationCard({ registration, ticket, slug, startsInLabel }: {
  registration: EventRegistration;
  ticket: EventTicket;
  slug: string;
  startsInLabel: string;
}) {
  const emailStart = registration.confirmationMessage.indexOf(registration.attendeeEmail);
  const emailEnd = emailStart + registration.attendeeEmail.length;

  return (
    <section aria-labelledby="registration-title" className="overflow-hidden rounded-2xl border border-(--border-subtle) bg-(--surface-card)">
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <Image src={registration.attendeeAvatarUrl} alt="" width={44} height={44} className="shrink-0 rounded-full" />
          <span className="rounded-full border border-amber-900/10 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-950 tabular-nums">
            Starting in <strong className="font-semibold text-(--accent-countdown)">{startsInLabel}</strong>
          </span>
        </div>

        {registration.status === 'going' ? (
          <>
            <h2 id="registration-title" className="mt-2.5 text-[1.625rem] leading-tight font-bold tracking-[-0.04em]">You&apos;re In</h2>
            <p className="mt-1 text-sm leading-relaxed text-(--text-secondary) [overflow-wrap:anywhere]">
              {emailStart >= 0 ? (
                <>
                  {registration.confirmationMessage.slice(0, emailStart)}
                  <strong className="font-medium text-(--text-primary)">{registration.attendeeEmail}</strong>
                  {registration.confirmationMessage.slice(emailEnd)}
                </>
              ) : registration.confirmationMessage}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a href="/api/calendar" className={cn(buttonVariants({ variant: 'secondary' }), 'min-h-11 gap-1.5 px-2.5 md:min-h-9')}>
                  <CalendarPlus size={16} aria-hidden="true" /> Add to Calendar
                </a>
                {ticket.status === 'valid' && (
                  <>
                    <TicketPass title={ticket.eventTitle} qrCodeImageUrl={ticket.qrCodeImageUrl} attendeeName={ticket.attendeeName} attendeeEmail={ticket.attendeeEmail} />
                    <WalletPass />
                  </>
                )}
              </div>
              <InviteFriendDialog slug={slug} />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-(--text-secondary)">
              No longer able to attend? Notify the host by <CancelRegistrationDialog slug={slug} />.
            </p>
          </>
        ) : (
          <>
            <h2 id="registration-title" className="mt-2.5 text-[1.625rem] leading-tight font-bold tracking-[-0.04em]">Registration Canceled</h2>
            <p className="mt-1 text-sm leading-relaxed text-(--text-secondary)">Your registration has been canceled. You can register again if your plans change.</p>
            <RegisterAgainButton slug={slug} />
          </>
        )}
      </div>

      <ReminderPreference slug={slug} readiness={registration.readiness} />
    </section>
  );
}
