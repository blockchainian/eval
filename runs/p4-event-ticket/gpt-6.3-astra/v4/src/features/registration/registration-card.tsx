import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventDetail, EventTicket } from '@/types/event';
import { CancelRegistration, RegisterAgain } from './attendance';
import { InviteFriend } from './invite-friend';
import { ReminderSettings } from './reminder-settings';
import { TicketPass } from './ticket-pass';

function WalletInfo() {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Apple Wallet"
        className={buttonVariants({ variant: 'secondary', size: 'icon', className: 'max-md:size-11' })}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={22} height={19} />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Apple Wallet</DialogTitle>
        <DialogDescription className="my-4">
          A Wallet pass is unavailable for this event. Show your ticket QR code at check-in.
        </DialogDescription>
        <DialogClose className={buttonVariants({ size: 'lg' })}>Close</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

export function RegistrationCard({ event, ticket }: { event: EventDetail; ticket: EventTicket }) {
  const { registration, schedule } = event;
  const { attendeeEmail, confirmationMessage } = registration;
  const [beforeEmail, afterEmail] = confirmationMessage.split(attendeeEmail);

  return (
    <section className="rounded-2xl border border-(--border-subtle) bg-(--surface-card) text-sm text-(--text-secondary)">
      <div className="p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Image src={registration.attendeeAvatarUrl} alt={registration.attendeeName} width={44} height={44} className="rounded-full" />
          <span className="rounded-full bg-white px-3 py-1.5 text-xs font-medium tabular-nums ring-1 ring-black/5">
            Starting in <strong className="text-(--accent-countdown)">{schedule.startsInLabel}</strong>
          </span>
        </div>

        {registration.status === 'going' ? (
          <>
            <h2 className="text-2xl font-bold tracking-tight text-(--text-primary)">You&apos;re In</h2>
            <p className="mt-1 wrap-anywhere">
              {beforeEmail}
              {afterEmail !== undefined && <strong className="font-medium text-(--text-primary)">{attendeeEmail}</strong>}
              {afterEmail}
            </p>

            <div className="my-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <a href="/api/calendar" download className={buttonVariants({ variant: 'secondary', className: 'max-md:h-11' })}>
                  <CalendarPlus size={17} /> Add to Calendar
                </a>
                <TicketPass ticket={ticket} />
                <WalletInfo />
              </div>
              <InviteFriend />
            </div>

            <CancelRegistration />
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold tracking-tight text-(--text-primary)">Registration Canceled</h2>
            <p className="mt-1 mb-4">Your ticket is no longer valid. Register again to attend.</p>
            <RegisterAgain />
          </>
        )}
      </div>

      <ReminderSettings readiness={registration.readiness} />
    </section>
  );
}
