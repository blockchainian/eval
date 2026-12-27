'use client';

import Image from 'next/image';
import { useId, useOptimistic, useState, useTransition, type FormEvent } from 'react';
import {
  CalendarPlus,
  ChevronRight,
  CornerUpRight,
  QrCode,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  cancelRegistrationAction,
  inviteFriendAction,
  restoreRegistrationAction,
  updateReminderChannelAction,
} from '@/features/event-detail/actions';
import { TicketQrModal } from '@/features/event-detail/components/ticket-qr-modal';
import type {
  EventRegistration,
  EventTicket,
  RegistrationReadiness,
  ReminderChannel,
} from '@/types/event';
import { cn } from '@/utils/cn';

const REMINDER_CHANNELS: readonly ReminderChannel[] = ['Email', 'SMS', 'None'];

interface RegistrationCardProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsInLabel: string;
  eventTitle: string;
}

export function RegistrationCard({
  registration,
  ticket,
  startsInLabel,
  eventTitle,
}: RegistrationCardProps) {
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isReminderDialogOpen, setIsReminderDialogOpen] = useState(false);

  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [isStatusPending, startStatusTransition] = useTransition();

  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic<
    RegistrationReadiness,
    ReminderChannel
  >(registration.readiness, (currentReadiness, nextChannel) => ({
    ...currentReadiness,
    reminderChannel: nextChannel,
    summary: `Profile Complete · Reminder: ${nextChannel}`,
  }));

  const isCancelled = registration.status === 'cancelled';

  function handleRestoreRegistration() {
    setRegistrationError(null);
    startStatusTransition(async () => {
      const result = await restoreRegistrationAction();
      if (!result.ok) {
        setRegistrationError(result.error);
      }
    });
  }

  return (
    <section
      aria-label="Registration status"
      className="mt-5 overflow-hidden rounded-2xl border border-black/[0.06] bg-[#f8f8fa] shadow-[0_1px_3px_rgba(19,21,23,0.03)]"
    >
      <div className="px-5 pt-4 pb-4">
        <div className="flex items-start justify-between gap-3">
          <Image
            src={registration.attendeeAvatarUrl}
            alt={registration.attendeeName}
            width={42}
            height={42}
            className="size-[42px] shrink-0 rounded-full object-cover ring-1 ring-black/5"
          />

          <div className="inline-flex items-center gap-1 rounded-full bg-[#eef0f2] px-3 py-1 text-[12px] font-medium text-[#5c6168]">
            <span>Starting in</span>
            <span className="font-semibold text-[#b85112]">{startsInLabel}</span>
          </div>
        </div>

        {isCancelled ? (
          <div className="mt-3.5">
            <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[#131517]">
              Registration Cancelled
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-[#5c6168]">
              You cancelled your spot for {eventTitle}. Changed your mind? You can register again anytime.
            </p>

            {registrationError ? (
              <p role="alert" className="mt-2.5 text-sm font-medium text-red-700">
                {registrationError}
              </p>
            ) : null}

            <div className="mt-4">
              <Button
                type="button"
                onClick={handleRestoreRegistration}
                disabled={isStatusPending}
                className="min-h-11 rounded-lg bg-[#131517] px-4 text-sm font-semibold text-white hover:bg-[#2a2d32] md:min-h-9"
              >
                {isStatusPending ? 'Restoring...' : 'Register Again'}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <h2 className="mt-3 text-[22px] font-bold tracking-[-0.02em] text-[#131517]">
              You&apos;re In
            </h2>
            <p className="mt-1 text-[14px] leading-snug text-[#5c6168]">
              {registration.confirmationMessage}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/calendar"
                  download
                  className={cn(
                    buttonVariants({ variant: 'secondary' }),
                    'min-h-11 gap-1.5 rounded-lg bg-[#eeedf1] px-3 text-[13px] font-medium text-[#45484f] hover:bg-[#e4e3e8] md:min-h-8 md:h-8',
                  )}
                >
                  <CalendarPlus className="size-3.5" aria-hidden="true" />
                  <span>Add to Calendar</span>
                </a>

                <button
                  type="button"
                  aria-label="Show ticket QR code"
                  onClick={() => setIsTicketModalOpen(true)}
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'icon' }),
                    'min-h-11 min-w-11 rounded-lg bg-[#eeedf1] text-[#45484f] hover:bg-[#e4e3e8] md:size-8 md:min-h-8 md:min-w-8',
                  )}
                >
                  <QrCode className="size-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label="Add to Apple Wallet"
                  onClick={() => setIsTicketModalOpen(true)}
                  className={cn(
                    buttonVariants({ variant: 'secondary', size: 'icon' }),
                    'min-h-11 min-w-11 rounded-lg bg-[#eeedf1] text-[#45484f] hover:bg-[#e4e3e8] md:size-8 md:min-h-8',
                  )}
                >
                  <Image
                    src="/images/apple-wallet.svg"
                    alt=""
                    width={18}
                    height={15}
                    className="h-[15px] w-[18px]"
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsInviteDialogOpen(true)}
                className={cn(
                  buttonVariants({ variant: 'secondary' }),
                  'min-h-11 gap-1.5 rounded-lg bg-[#eeedf1] px-3 text-[13px] font-medium text-[#45484f] hover:bg-[#e4e3e8] md:min-h-8 md:h-8',
                )}
              >
                <CornerUpRight className="size-3.5" aria-hidden="true" />
                <span>Invite a Friend</span>
              </button>
            </div>

            <p className="mt-3.5 text-[13px] leading-relaxed text-[#5c6168]">
              No longer able to attend? Notify the host by{' '}
              <button
                type="button"
                onClick={() => setIsCancelDialogOpen(true)}
                className="inline-flex min-h-11 items-center underline decoration-[#9fa4ac] underline-offset-2 transition-colors hover:text-[#131517] hover:decoration-[#131517] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#131517] md:inline md:min-h-0"
              >
                canceling your registration
              </button>
              .
            </p>
          </>
        )}
      </div>

      <div className="border-t border-black/[0.06]">
        <button
          type="button"
          onClick={() => setIsReminderDialogOpen(true)}
          className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-black/[0.025] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#131517]"
        >
          <div className="min-w-0">
            <span className="block text-[14.5px] font-semibold text-[#5c6168]">
              {optimisticReadiness.title}
            </span>
            <span className="mt-0.5 block text-[13px] text-[#686d75]">
              {optimisticReadiness.summary}
            </span>
          </div>
          <ChevronRight className="size-4 shrink-0 text-[#686d75]" aria-hidden="true" />
        </button>
      </div>

      <TicketQrModal
        ticket={ticket}
        open={isTicketModalOpen}
        onOpenChange={setIsTicketModalOpen}
      />

      <InviteFriendDialog
        open={isInviteDialogOpen}
        onOpenChange={setIsInviteDialogOpen}
        eventTitle={eventTitle}
        initialInvitedEmails={registration.invitedEmails}
      />

      <CancelRegistrationDialog
        open={isCancelDialogOpen}
        onOpenChange={setIsCancelDialogOpen}
        eventTitle={eventTitle}
      />

      <ReminderPreferenceDialog
        open={isReminderDialogOpen}
        onOpenChange={setIsReminderDialogOpen}
        currentChannel={optimisticReadiness.reminderChannel}
        onOptimisticChannelChange={setOptimisticReadiness}
      />
    </section>
  );
}

interface InviteFriendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventTitle: string;
  initialInvitedEmails: string[];
}

function InviteFriendDialog({
  open,
  onOpenChange,
  eventTitle,
  initialInvitedEmails,
}: InviteFriendDialogProps) {
  const emailInputId = useId();
  const [friendEmail, setFriendEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setErrorMessage(null);
      setSuccessMessage(null);
      setFriendEmail('');
    }
    onOpenChange(nextOpen);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await inviteFriendAction(friendEmail);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setSuccessMessage(`Invitation sent to ${result.data?.invitedEmail ?? friendEmail}.`);
      setFriendEmail('');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Send an invitation to join {eventTitle}.
        </DialogDescription>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor={emailInputId}
              className="block text-sm font-medium text-[#131517]"
            >
              Friend&apos;s email
            </label>
            <input
              id={emailInputId}
              type="email"
              autoComplete="email"
              value={friendEmail}
              onChange={(event) => setFriendEmail(event.target.value)}
              placeholder="friend@example.com"
              aria-invalid={errorMessage ? 'true' : undefined}
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#686d75] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#131517]"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {successMessage ? (
            <p role="status" className="text-sm font-medium text-emerald-700">
              {successMessage}
            </p>
          ) : null}

          {initialInvitedEmails.length > 0 ? (
            <div className="rounded-lg bg-[#f3f5f7] px-3 py-2 text-xs text-[#5c6168]">
              <span className="font-medium text-[#131517]">Invited:</span>{' '}
              {initialInvitedEmails.join(', ')}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              className={cn(
                buttonVariants({ variant: 'secondary' }),
                'min-h-11 md:min-h-9',
              )}
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:min-h-9"
            >
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface CancelRegistrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventTitle: string;
}

function CancelRegistrationDialog({
  open,
  onOpenChange,
  eventTitle,
}: CancelRegistrationDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setErrorMessage(null);
    }
    onOpenChange(nextOpen);
  }

  function handleConfirmCancel() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await cancelRegistrationAction();
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Cancel Registration</DialogTitle>
        <DialogDescription className="mt-1.5">
          Are you sure you want to cancel your registration for {eventTitle}? We will let the host know you can no longer attend.
        </DialogDescription>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-sm font-medium text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            autoFocus
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'min-h-11 md:min-h-9',
            )}
          >
            Keep Spot
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirmCancel}
            className="min-h-11 md:min-h-9"
          >
            {isPending ? 'Canceling...' : 'Confirm Cancel'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ReminderPreferenceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentChannel: ReminderChannel;
  onOptimisticChannelChange: (channel: ReminderChannel) => void;
}

function ReminderPreferenceDialog({
  open,
  onOpenChange,
  currentChannel,
  onOptimisticChannelChange,
}: ReminderPreferenceDialogProps) {
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(currentChannel);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setSelectedChannel(currentChannel);
      setErrorMessage(null);
    }
    onOpenChange(nextOpen);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      onOptimisticChannelChange(selectedChannel);
      const result = await updateReminderChannelAction(selectedChannel);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Event Reminders</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before the event starts.
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <fieldset className="space-y-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_CHANNELS.map((channel) => {
              const isSelected = selectedChannel === channel;
              return (
                <label
                  key={channel}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isSelected
                      ? 'border-[#131517] bg-[#f3f5f7] text-[#131517]'
                      : 'border-black/10 bg-white text-[#5c6168] hover:bg-[#f8f8fa]',
                  )}
                >
                  <span>{channel}</span>
                  <input
                    type="radio"
                    name="reminderChannel"
                    value={channel}
                    checked={isSelected}
                    onChange={() => setSelectedChannel(channel)}
                    className="size-4 accent-[#131517]"
                  />
                </label>
              );
            })}
          </fieldset>

          {errorMessage ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              className={cn(
                buttonVariants({ variant: 'secondary' }),
                'min-h-11 md:min-h-9',
              )}
            >
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:min-h-9"
            >
              {isPending ? 'Saving...' : 'Save Reminder'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
