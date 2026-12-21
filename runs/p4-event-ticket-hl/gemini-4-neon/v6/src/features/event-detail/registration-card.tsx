'use client';

import {
  CalendarPlus,
  ChevronRight,
  Forward,
  RotateCcw,
} from 'lucide-react';
import Image from 'next/image';
import { useOptimistic, useState, useTransition } from 'react';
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
import { TicketQrModal } from '@/features/event-detail/ticket-qr-modal';
import type {
  EventRegistration,
  EventTicket,
  ReminderChannel,
} from '@/types/event';
import { cn } from '@/utils/cn';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface RegistrationCardProps {
  registration: EventRegistration;
  startsInLabel: string;
  ticket: EventTicket;
}

export function RegistrationCard({
  registration,
  startsInLabel,
  ticket,
}: RegistrationCardProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);
  const [isInvitePending, startInviteTransition] = useTransition();

  const [reminderOpen, setReminderOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    registration.readiness.reminderChannel,
  );
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [isReminderPending, startReminderTransition] = useTransition();
  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic(
    registration.readiness,
    (current, nextChannel: ReminderChannel) => ({
      ...current,
      reminderChannel: nextChannel,
      summary: `${current.profileComplete ? 'Profile Complete' : 'Profile Incomplete'} · Reminder: ${nextChannel}`,
    }),
  );

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelPending, startCancelTransition] = useTransition();

  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [isRestorePending, startRestoreTransition] = useTransition();

  function handleInviteSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteError(null);
    setInviteSuccess(null);

    startInviteTransition(async () => {
      const result = await inviteFriendAction(inviteEmail);
      if (!result.ok) {
        setInviteError(result.error ?? 'Failed to invite friend.');
        return;
      }

      const invited = result.data?.invitedEmail ?? inviteEmail.trim();
      setInviteEmail('');
      setInviteSuccess(`Invitation sent to ${invited}.`);
    });
  }

  function handleReminderSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReminderError(null);

    startReminderTransition(async () => {
      setOptimisticReadiness(selectedChannel);
      const result = await updateReminderChannelAction(selectedChannel);
      if (!result.ok) {
        setReminderError(result.error ?? 'Failed to update reminder preference.');
        return;
      }

      setReminderOpen(false);
    });
  }

  function handleCancelConfirm() {
    setCancelError(null);

    startCancelTransition(async () => {
      const result = await cancelRegistrationAction();
      if (!result.ok) {
        setCancelError(result.error ?? 'Failed to cancel registration.');
        return;
      }

      setCancelOpen(false);
    });
  }

  function handleRestore() {
    setRestoreError(null);

    startRestoreTransition(async () => {
      const result = await restoreRegistrationAction();
      if (!result.ok) {
        setRestoreError(result.error ?? 'Failed to restore registration.');
      }
    });
  }

  if (registration.status === 'cancelled') {
    return (
      <section
        aria-label="Registration status"
        className="mt-6 overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[0_1px_2px_rgba(19,21,23,0.03)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="relative size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>

          <span className="inline-flex h-[26px] items-center rounded-full bg-[#eeedf1] px-2.5 text-[12px] font-medium text-[#5c6168]">
            Registration Cancelled
          </span>
        </div>

        <h2 className="mt-3 text-[21px] font-bold tracking-[-0.015em] text-[#131517]">
          You&apos;re No Longer Going
        </h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-[#5c6168]">
          Your spot for {ticket.eventTitle} has been released. Changed your mind?
          You can restore your registration anytime.
        </p>

        {restoreError ? (
          <p role="alert" className="mt-2 text-xs font-medium text-red-700">
            {restoreError}
          </p>
        ) : null}

        <div className="mt-4">
          <Button
            type="button"
            onClick={handleRestore}
            disabled={isRestorePending}
            className="min-h-11 rounded-[10px] px-4 text-[13.5px] font-medium md:min-h-9"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>{isRestorePending ? 'Restoring...' : 'Register Again'}</span>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Registration confirmation"
      className="mt-6 overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_1px_2px_rgba(19,21,23,0.03)]"
    >
      <div className="p-5 pb-4.5">
        <div className="flex items-start justify-between gap-3">
          <div className="relative size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={40}
              height={40}
              className="size-full object-cover"
            />
          </div>

          <div className="inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full bg-[#eeedf1] px-2.5 text-[12px] font-medium text-[#5c6168]">
            <span>Starting in</span>
            <span className="font-semibold text-[var(--accent-countdown)]">
              {startsInLabel}
            </span>
          </div>
        </div>

        <h2 className="mt-3.5 text-[22px] font-bold leading-tight tracking-[-0.015em] text-[#131517]">
          You&apos;re In
        </h2>
        <p className="mt-1.5 text-[14.5px] leading-snug text-[#5c6168]">
          {registration.confirmationMessage.includes(registration.attendeeEmail) ? (
            <>
              {registration.confirmationMessage.split(registration.attendeeEmail)[0]}
              <span className="font-medium text-[#3b3f45]">
                {registration.attendeeEmail}
              </span>
              {registration.confirmationMessage.split(registration.attendeeEmail)[1]}
            </>
          ) : (
            registration.confirmationMessage
          )}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/calendar"
              download="ruby-sg-november-meetup.ics"
              className={cn(
                buttonVariants({ variant: 'secondary' }),
                'min-h-11 rounded-[8px] bg-[#eeedf1] px-3 text-[13px] font-medium text-[#454a52] hover:bg-[#e3e2e7] md:min-h-0 md:h-[30px]',
              )}
            >
              <CalendarPlus
                className="size-[14px] stroke-[1.8] text-[#5c6168]"
                aria-hidden="true"
              />
              <span>Add to Calendar</span>
            </a>

            <TicketQrModal ticket={ticket} />
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setInviteError(null);
              setInviteSuccess(null);
              setInviteOpen(true);
            }}
            className="min-h-11 rounded-[8px] bg-[#eeedf1] px-3 text-[13px] font-medium text-[#454a52] hover:bg-[#e3e2e7] md:min-h-0 md:h-[30px]"
          >
            <Forward
              className="size-[14px] stroke-[1.8] text-[#5c6168]"
              aria-hidden="true"
            />
            <span>Invite a Friend</span>
          </Button>
        </div>

        <p className="mt-4 text-[13.5px] leading-relaxed text-[#5c6168]">
          No longer able to attend? Notify the host by{' '}
          <button
            type="button"
            onClick={() => {
              setCancelError(null);
              setCancelOpen(true);
            }}
            className="inline min-h-11 align-baseline font-normal text-[#5c6168] underline decoration-[#b8bdc4] underline-offset-[3px] transition-colors hover:text-[#131517] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:min-h-0"
          >
            canceling your registration
          </button>
          .
        </p>
      </div>

      <div className="mx-5 border-t border-[var(--border-subtle)]" />

      <div>
        <button
          type="button"
          onClick={() => {
            setSelectedChannel(optimisticReadiness.reminderChannel);
            setReminderError(null);
            setReminderOpen(true);
          }}
          className="flex min-h-[72px] w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-black/[0.02] focus-visible:bg-black/[0.03] focus-visible:outline-none"
        >
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold leading-snug text-[#686d75]">
              {optimisticReadiness.title}
            </p>
            <p className="mt-0.5 text-[13px] leading-snug text-[#686d75]">
              {optimisticReadiness.summary}
            </p>
          </div>

          <ChevronRight
            className="size-4 shrink-0 text-[#767b82]"
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Invite a Friend Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
          <DialogTitle>Invite a Friend</DialogTitle>
          <DialogDescription className="mt-1">
            Send an email invitation to join {ticket.eventTitle}.
          </DialogDescription>

          <form onSubmit={handleInviteSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="invite-friend-email"
                className="block text-xs font-medium text-[#3b3f45]"
              >
                Friend&apos;s Email
              </label>
              <input
                id="invite-friend-email"
                name="email"
                type="email"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="friend@example.com"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#686d75] focus:border-neutral-900 focus:outline-none md:min-h-9"
              />
            </div>

            {inviteError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {inviteError}
              </p>
            ) : null}

            {inviteSuccess ? (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {inviteSuccess}
              </p>
            ) : null}

            {registration.invitedEmails.length > 0 ? (
              <div className="rounded-lg bg-[#f3f5f7] px-3 py-2">
                <p className="text-xs font-medium text-[#5c6168]">Invited</p>
                <ul className="mt-1 space-y-0.5 text-xs text-[#131517]">
                  {registration.invitedEmails.map((email) => (
                    <li key={email}>{email}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:min-h-9"
                  />
                }
              >
                Close
              </DialogClose>

              <Button
                type="submit"
                disabled={isInvitePending}
                className="min-h-11 md:min-h-9"
              >
                {isInvitePending ? 'Sending...' : 'Send Invite'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reminder Channel Dialog */}
      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
          <DialogTitle>Event Reminder</DialogTitle>
          <DialogDescription className="mt-1">
            Choose how you want to be reminded before the event starts.
          </DialogDescription>

          <form onSubmit={handleReminderSubmit} className="mt-4 space-y-3">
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
                        ? 'border-neutral-900 bg-neutral-50 text-[#131517]'
                        : 'border-neutral-200 bg-white text-[#5c6168] hover:border-neutral-300',
                    )}
                  >
                    <span>{channel}</span>
                    <input
                      type="radio"
                      name="reminderChannel"
                      value={channel}
                      checked={isSelected}
                      onChange={() => setSelectedChannel(channel)}
                      className="size-4 accent-neutral-900"
                    />
                  </label>
                );
              })}
            </fieldset>

            {reminderError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {reminderError}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:min-h-9"
                  />
                }
              >
                Cancel
              </DialogClose>

              <Button
                type="submit"
                disabled={isReminderPending}
                className="min-h-11 md:min-h-9"
              >
                {isReminderPending ? 'Saving...' : 'Save Reminder'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Registration Confirmation Dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
          <DialogTitle>Cancel Registration?</DialogTitle>
          <DialogDescription className="mt-1">
            We&apos;ll notify the host that you can no longer attend{' '}
            {ticket.eventTitle}. You can register again later if plans change.
          </DialogDescription>

          {cancelError ? (
            <p role="alert" className="mt-3 text-xs font-medium text-red-700">
              {cancelError}
            </p>
          ) : null}

          <div className="mt-5 flex items-center justify-end gap-2">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11 md:min-h-9"
                />
              }
            >
              Keep Registration
            </DialogClose>

            <Button
              type="button"
              variant="destructive"
              onClick={handleCancelConfirm}
              disabled={isCancelPending}
              className="min-h-11 md:min-h-9"
            >
              {isCancelPending ? 'Canceling...' : 'Confirm Cancel'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
