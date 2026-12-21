import { CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  CancelRegistrationDialog,
  RestoreRegistrationButton,
} from '@/features/event-detail/cancel-registration-dialog';
import { InviteFriendDialog } from '@/features/event-detail/invite-friend-dialog';
import { ReminderDialog } from '@/features/event-detail/reminder-dialog';
import { TicketModalTriggers } from '@/features/event-detail/ticket-modal';
import type { EventDetail, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  event: EventDetail;
  ticket: EventTicket;
}

function renderConfirmationMessage(message: string, email: string) {
  const emailIndex = message.indexOf(email);
  if (emailIndex === -1) {
    return message;
  }

  const before = message.slice(0, emailIndex);
  const after = message.slice(emailIndex + email.length);

  return (
    <>
      {before}
      <span className="font-medium text-[#464a50]">{email}</span>
      {after}
    </>
  );
}

export function RegistrationCard({ event, ticket }: RegistrationCardProps) {
  const { registration, schedule } = event;
  const isCancelled = registration.status === 'cancelled';

  return (
    <section
      aria-label="Event registration"
      className="mt-5 overflow-hidden rounded-[14px] border border-black/[0.06] bg-[#f8f8fa] shadow-[0_2px_12px_rgba(19,21,23,0.04)]"
    >
      <div className="p-[18px] pb-[14px]">
        <div className="flex items-start justify-between gap-3">
          <div className="relative size-[42px] shrink-0 overflow-hidden rounded-full">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={42}
              height={42}
              className="size-full object-cover"
            />
          </div>

          <div className="inline-flex h-[26px] items-center gap-1 rounded-lg bg-[#efeff2] px-2.5 text-[12.5px] leading-none font-medium">
            <span className="text-[#5c6168]">Starting in</span>
            <span className="font-semibold text-[#c85d17]">
              {schedule.startsInLabel}
            </span>
          </div>
        </div>

        {isCancelled ? (
          <div className="mt-4">
            <h2 className="text-[21px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#131517]">
              Registration Cancelled
            </h2>
            <p className="mt-1.5 text-[14.5px] leading-[1.45] text-[#5c6168]">
              You have cancelled your spot for {event.title}. You can register
              again anytime while spots remain.
            </p>
            <RestoreRegistrationButton slug={event.slug} />
          </div>
        ) : (
          <>
            <h2 className="mt-3.5 text-[21px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#131517]">
              You&apos;re In
            </h2>

            <p className="mt-1 text-[14.5px] leading-[1.45] text-[#5c6168]">
              {renderConfirmationMessage(
                registration.confirmationMessage,
                registration.attendeeEmail,
              )}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/calendar?slug=${encodeURIComponent(event.slug)}`}
                  download={`${event.slug}.ics`}
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'sm' }),
                    'min-h-11 rounded-lg bg-[#efeff1] px-3 text-[13px] font-medium text-[#464a50] hover:bg-[#e5e5e9] hover:text-[#131517] md:min-h-0 md:h-[30px]',
                  )}
                >
                  <CalendarPlus
                    className="size-[14px] stroke-[1.9]"
                    aria-hidden="true"
                  />
                  <span>Add to Calendar</span>
                </a>

                <TicketModalTriggers ticket={ticket} />
              </div>

              <InviteFriendDialog
                slug={event.slug}
                eventTitle={event.title}
                invitedEmails={registration.invitedEmails}
              />
            </div>

            <p className="mt-4 text-[13.5px] leading-[1.45] text-[#5c6168]">
              No longer able to attend? Notify the host by{' '}
              <CancelRegistrationDialog
                slug={event.slug}
                eventTitle={event.title}
              />
              .
            </p>
          </>
        )}
      </div>

      {!isCancelled ? (
        <div className="px-[18px]">
          <div className="border-t border-[#e8e9ec]">
            <ReminderDialog
              slug={event.slug}
              readiness={registration.readiness}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
