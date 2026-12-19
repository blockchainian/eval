import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  CancelRegistrationDialog,
  RestoreRegistrationButton,
} from '@/features/event-detail/components/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/components/invite-friend-dialog';
import { ReminderDialog } from '@/features/event-detail/components/reminder-dialog';
import { TicketPassDialog } from '@/features/event-detail/components/ticket-pass-dialog';
import type { EventDetail, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  event: EventDetail;
  ticket: EventTicket;
}

export function RegistrationCard({ event, ticket }: RegistrationCardProps) {
  const { registration, schedule } = event;
  const isCancelled = registration.status === 'cancelled';

  return (
    <section
      aria-labelledby="registration-status-heading"
      className="mt-6 overflow-hidden rounded-[16px] border border-black/[0.07] bg-[#fbfbfc] shadow-[0_1px_3px_rgba(19,21,23,0.04)]"
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={42}
            height={42}
            className="size-[42px] rounded-full object-cover ring-1 ring-black/10"
          />

          <div className="rounded-[8px] bg-[#f1f2f4] px-2.5 py-1 text-[12.5px] font-medium whitespace-nowrap text-[#5c6168]">
            Starting in{' '}
            <span className="font-semibold text-[#b44c10]">
              {schedule.startsInLabel}
            </span>
          </div>
        </div>

        <h2
          id="registration-status-heading"
          className="mt-3 text-[20px] leading-tight font-bold tracking-[-0.015em] text-[#131517]"
        >
          {isCancelled ? 'Registration Cancelled' : "You're In"}
        </h2>

        <p className="mt-1.5 text-[14px] leading-snug text-[#5c6168]">
          {isCancelled
            ? 'Your registration has been cancelled and your spot was released.'
            : registration.confirmationMessage}
        </p>

        {isCancelled ? (
          <div className="mt-4">
            <RestoreRegistrationButton />
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download={`${event.slug}.ics`}
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'default' }),
                    'min-h-11 rounded-[10px] bg-[#eeedf1] px-3.5 text-[13.5px] font-medium text-[#131517] hover:bg-[#e3e2e8] md:h-9 md:min-h-0',
                  )}
                >
                  <CalendarPlus
                    className="size-4 text-[#5c6168]"
                    aria-hidden="true"
                  />
                  <span>Add to Calendar</span>
                </a>

                <TicketPassDialog ticket={ticket} />
              </div>

              <InviteFriendDialog
                eventTitle={event.title}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13.5px] leading-snug text-[#5c6168]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog eventTitle={event.title} />.
            </p>
          </>
        )}
      </div>

      {isCancelled ? null : (
        <ReminderDialog
          title={registration.readiness.title}
          initialChannel={registration.readiness.reminderChannel}
          profileComplete={registration.readiness.profileComplete}
        />
      )}
    </section>
  );
}
