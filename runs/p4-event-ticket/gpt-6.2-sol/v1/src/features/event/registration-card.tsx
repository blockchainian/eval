import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { InviteFriendDialog } from '@/features/event/message-dialogs';
import { CancelRegistrationDialog, RestoreRegistrationButton } from '@/features/event/registration-controls';
import { ReminderDialog } from '@/features/event/reminder-dialog';
import { TicketControl, WalletControl } from '@/features/event/ticket-controls';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

export function RegistrationCard({
  slug,
  registration,
  startsIn,
  ticket,
}: {
  slug: string;
  registration: EventRegistration;
  startsIn: string;
  ticket: EventTicket;
}) {
  const { eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl } = ticket;
  const isGoing = registration.status === 'going';

  return (
    <section
      aria-labelledby="registration-heading"
      className="mt-[21px] rounded-[13px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-[18px] shadow-[0_1px_2px_#13151710]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Image src={registration.attendeeAvatarUrl} alt="" width={40} height={40} className="rounded-full" />
        <p className="rounded-full bg-[#eceff1] px-2.5 py-1 text-xs leading-[18px] text-[var(--text-secondary)]">
          Starting in <strong className="font-semibold text-[#a34b12]">{startsIn}</strong>
        </p>
      </div>
      <h2 id="registration-heading" className="mt-2.5 text-[22px] leading-[30px] font-bold tracking-[-0.025em]">
        {isGoing ? "You're In" : 'Registration Cancelled'}
      </h2>

      {isGoing ? (
        <>
          <p className="text-[15.5px] leading-6 tracking-[-0.016em] text-[var(--text-secondary)] [overflow-wrap:anywhere]">
            {registration.confirmationMessage}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href="/api/calendar"
              download
              className={cn(buttonVariants({ variant: 'secondary' }), 'h-11 bg-[#f0eff2] px-2.5 text-[var(--text-secondary)] md:h-[30px]')}
            >
              <CalendarPlus size={15} aria-hidden="true" /> Add to Calendar
            </a>
            {ticket.status === 'valid' && (
              <>
                <TicketControl ticket={{ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }} />
                <WalletControl />
              </>
            )}
            <div className="md:ml-auto">
              <InviteFriendDialog slug={slug} />
            </div>
          </div>

          <div className="mt-3 text-sm leading-5 text-[var(--text-secondary)]">
            No longer able to attend? Notify the host by{' '}
            <CancelRegistrationDialog slug={slug} />.
          </div>
          <div className="mt-3 border-t border-[var(--border-subtle)] pt-3 md:mt-4 md:pt-4">
            <ReminderDialog
              slug={slug}
              title={registration.readiness.title}
              summary={registration.readiness.summary}
              reminderChannel={registration.readiness.reminderChannel}
            />
          </div>
        </>
      ) : (
        <div className="mt-1">
          <p className="text-[var(--text-secondary)]">You can register again to get your ticket back.</p>
          <RestoreRegistrationButton slug={slug} />
        </div>
      )}
    </section>
  );
}
