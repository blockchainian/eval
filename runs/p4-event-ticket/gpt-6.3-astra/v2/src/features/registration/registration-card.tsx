import Image from 'next/image';
import { CalendarPlus, ScanQrCode, X } from 'lucide-react';
import { InviteFriendDialog } from '@/components/event-dialogs';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';
import {
  CancelRegistrationDialog,
  ReminderDialog,
  RestoreRegistrationButton,
} from './registration-controls';

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
}

const registrationButtonStyle = cn(
  buttonVariants({ variant: 'secondary' }),
  'h-11 bg-[#f0eff2] px-2.5 text-[#606568] md:h-[30px] md:gap-1.5',
);

export function RegistrationCard({
  registration,
  ticket,
  startsInLabel,
}: RegistrationCardProps) {
  const { attendeeEmail, confirmationMessage } = registration;
  const emailOffset = confirmationMessage.indexOf(attendeeEmail);

  return (
    <section className="rounded-xl bg-[#f8f8fa] px-[19px] pt-[19px] shadow-sm ring-1 ring-black/[0.025]">
      <div className="mb-3 flex items-start justify-between gap-2">
        <Image
          className="rounded-full"
          src={registration.attendeeAvatarUrl}
          alt={registration.attendeeName}
          width={40}
          height={40}
        />
        <span className="rounded-full bg-[#eff1f3] px-2.5 py-1 text-[13px] leading-[18px] text-[#606568]">
          Starting in <span className="font-medium text-[#ff690e]">{startsInLabel}</span>
        </span>
      </div>

      {registration.status === 'cancelled' ? (
        <div className="space-y-4 pb-5">
          <h2 className="text-[22px] leading-[26px] font-bold tracking-tight">
            Registration Cancelled
          </h2>
          <RestoreRegistrationButton registrationId={registration.id} />
        </div>
      ) : (
        <>
          <h2 className="text-[22px] leading-[26px] font-bold tracking-tight">You’re In</h2>
          <p className="mt-1 text-base leading-[23px] tracking-[-0.021em] text-[#606568]">
            {emailOffset < 0 ? confirmationMessage : (
              <>
                {confirmationMessage.slice(0, emailOffset)}
                <strong className="font-medium [overflow-wrap:anywhere]">{attendeeEmail}</strong>
                {confirmationMessage.slice(emailOffset + attendeeEmail.length)}
              </>
            )}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a href="/api/calendar" download className={registrationButtonStyle}>
              <CalendarPlus size={15} aria-hidden />
              Add to Calendar
            </a>
            {ticket.status === 'valid' && <TicketDialog ticket={ticket} />}
            <div className="md:ml-auto">
              <InviteFriendDialog />
            </div>
          </div>

          <p className="mt-3 mb-4 text-sm leading-[21px] tracking-[-0.012em] text-[#606568]">
            No longer able to attend? Notify the host by{' '}
            <CancelRegistrationDialog registrationId={registration.id} />.
          </p>
          <ReminderDialog readiness={registration.readiness} />
        </>
      )}
    </section>
  );
}

function TicketDialog({ ticket }: { ticket: EventTicket }) {
  const ticketButtonStyle = cn(registrationButtonStyle, 'w-11 px-0 md:w-[30px]');

  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={ticketButtonStyle}>
        <ScanQrCode size={16} aria-hidden />
      </DialogTrigger>
      <DialogTrigger aria-label="Show wallet pass" className={ticketButtonStyle}>
        <Image src="/images/apple-wallet.svg" width={15} height={13} alt="" />
      </DialogTrigger>

      <DialogContent className="top-[max(1rem,min(15dvh,50dvh-216px))] max-h-[calc(100dvh-2rem)] w-[min(340px,100vw-2rem)] translate-y-0 overflow-y-auto bg-white/85 p-0 backdrop-blur-xl">
        <DialogClose
          aria-label="Close ticket"
          className="absolute top-0 right-0 grid size-11 place-items-center md:opacity-0 md:focus-visible:opacity-100"
        >
          <X size={16} aria-hidden />
        </DialogClose>
        <div className="px-7 pt-11 pb-3.5 md:pt-7">
          <div className="flex justify-center rounded-2xl border-2 border-dashed border-black/[0.065] py-9">
            <Image
              src={ticket.qrCodeImageUrl}
              alt="Ticket QR code"
              width={200}
              height={200}
              unoptimized
            />
          </div>
          <DialogTitle className="mt-4 text-lg leading-6">{ticket.eventTitle}</DialogTitle>
        </div>

        <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-black/[0.065] px-7 pt-3 pb-4">
          <div>
            <dt className="text-[13px] leading-5">Name</dt>
            <dd className="truncate font-medium tracking-tight">{ticket.attendeeName}</dd>
          </div>
          <div>
            <dt className="text-[13px] leading-5">Email</dt>
            <dd className="truncate font-medium tracking-tight" title={ticket.attendeeEmail}>
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
