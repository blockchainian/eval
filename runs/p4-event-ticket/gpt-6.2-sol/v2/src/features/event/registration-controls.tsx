import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { InviteFriend } from './mutation-dialog';
import { AppleWalletDialog, TicketDialog, type TicketDetails } from './ticket-dialog';

export function RegistrationActions({ slug, ticket }: { slug: string; ticket: TicketDetails | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href="/api/calendar"
          download
          className={buttonVariants({ variant: 'secondary', className: 'h-11 md:h-10' })}
        >
          <CalendarPlus aria-hidden="true" size={16} />
          Add to Calendar
        </a>
        {ticket && <><TicketDialog ticket={ticket} /><AppleWalletDialog /></>}
      </div>
      <InviteFriend slug={slug} />
    </div>
  );
}
