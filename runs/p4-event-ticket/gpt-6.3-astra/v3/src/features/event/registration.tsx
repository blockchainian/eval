import { CalendarPlus, Share } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { ActionDialog, Reminder, Restore } from './controls';
import { Ticket } from './ticket';

const secondary = buttonVariants({ variant: 'secondary', className: 'max-md:h-11' });
const icon = buttonVariants({ variant: 'secondary', size: 'icon', className: 'max-md:size-11' });

function Confirmation({ registration }: { registration: EventRegistration }) {
  const { confirmationMessage, attendeeEmail } = registration;
  const [before, after] = confirmationMessage.split(attendeeEmail);

  return (
    <p className="mt-1 text-sm leading-relaxed text-(--text-secondary)">
      {before}
      {after !== undefined && <><strong className="font-medium text-(--text-primary)">{attendeeEmail}</strong>{after}</>}
    </p>
  );
}

type RegistrationProps = {
  registration: EventRegistration;
  countdown: string;
  ticket: EventTicket;
};

export function Registration({ registration, countdown, ticket }: RegistrationProps) {
  const going = registration.status === 'going';

  return (
    <section id="registration" className="@container rounded-[20px] border border-(--border-subtle) bg-(--surface-card)">
      <div className="p-5 @lg:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Image src={registration.attendeeAvatarUrl} alt={registration.attendeeName} width={44} height={44} className="rounded-full" />
          <span className="rounded-full bg-orange-100/60 px-3 py-1.5 text-[13px] font-medium text-(--text-secondary)">
            Starting in <strong className="font-semibold text-(--accent-countdown)">{countdown}</strong>
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">{going ? "You're In" : 'Registration Canceled'}</h2>
        {going ? (
          <>
            <Confirmation registration={registration} />
            <div className="my-5 flex flex-wrap items-center gap-2">
              <a href="/api/calendar" download className={`${secondary} @max-[460px]:grow`}>
                <CalendarPlus size={17} /> Add to Calendar
              </a>
              <Ticket ticket={ticket} className={icon} />
              <ActionDialog kind="invite" className={`${secondary} ml-auto @max-[460px]:w-full`}>
                <Share size={17} /> Invite a Friend
              </ActionDialog>
            </div>
            <p className="text-[13px] leading-5 text-(--text-secondary)">
              No longer able to attend? Notify the host by{' '}
              <ActionDialog kind="cancel" className="underline underline-offset-2 hover:text-black">
                canceling your registration
              </ActionDialog>.
            </p>
          </>
        ) : (
          <div className="mt-2 space-y-4">
            <p className="text-sm text-(--text-secondary)">Your ticket is no longer valid. Register again to attend.</p>
            <Restore />
          </div>
        )}
      </div>
      <Reminder title={registration.readiness.title} summary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel} />
    </section>
  );
}
