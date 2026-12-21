'use client';

import Image from 'next/image';
import {
  useActionState,
  useId,
  useOptimistic,
  useState,
  useTransition,
  type FormEvent,
} from 'react';
import {
  CalendarPlus,
  ChevronRight,
  QrCode,
  Share2,
  X,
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
  updateReminderAction,
  type FormActionState,
} from '@/features/event-detail/actions';
import { TicketPassModal } from '@/features/event-detail/ticket-pass-modal';
import type {
  EventRegistration,
  EventTicket,
  ReminderChannel,
} from '@/types/event';
import { cn } from '@/utils/cn';

interface RegistrationCardProps {
  registration: EventRegistration;
  scheduleStartsInLabel: string;
  ticket: Pick<
    EventTicket,
    'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
  >;
}

const REMINDER_OPTIONS: ReadonlyArray<{
  value: ReminderChannel;
  label: string;
  description: string;
}> = [
  {
    value: 'Email',
    label: 'Email',
    description: 'Receive event reminders in your inbox.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Receive a text reminder before the event starts.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send automated event reminders.',
  },
];

const INITIAL_FORM_STATE: FormActionState = {
  status: 'idle',
};

function formatReadinessSummary(
  summary: string,
  currentChannel: ReminderChannel,
  nextChannel: ReminderChannel,
): string {
  if (nextChannel === currentChannel) {
    return summary;
  }

  if (summary.includes(`Reminder: ${currentChannel}`)) {
    return summary.replace(
      `Reminder: ${currentChannel}`,
      `Reminder: ${nextChannel}`,
    );
  }

  return `Profile Complete · Reminder: ${nextChannel}`;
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
      <span className="font-medium text-[var(--text-primary)]">{email}</span>
      {after}
    </>
  );
}

export function RegistrationCard({
  registration,
  scheduleStartsInLabel,
  ticket,
}: RegistrationCardProps) {
  const [ticketOpen, setTicketOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    registration.readiness.reminderChannel,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const [isRegistrationPending, startRegistrationTransition] = useTransition();
  const [isReminderPending, startReminderTransition] = useTransition();

  const [optimisticChannel, setOptimisticChannel] = useOptimistic(
    registration.readiness.reminderChannel,
    (_current: ReminderChannel, nextChannel: ReminderChannel) => nextChannel,
  );

  const [inviteState, inviteFormAction, isInvitePending] = useActionState(
    inviteFriendAction,
    INITIAL_FORM_STATE,
  );

  const inviteEmailId = useId();
  const inviteErrorId = useId();

  const optimisticSummary = formatReadinessSummary(
    registration.readiness.summary,
    registration.readiness.reminderChannel,
    optimisticChannel,
  );

  function handleOpenReminderDialog() {
    setActionError(null);
    setSelectedChannel(optimisticChannel);
    setReminderOpen(true);
  }

  function handleSaveReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);

    startReminderTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await updateReminderAction(selectedChannel);

      if (!result.ok) {
        setActionError(result.error ?? 'Failed to update reminder preference.');
        return;
      }

      setReminderOpen(false);
    });
  }

  function handleConfirmCancel() {
    setActionError(null);

    startRegistrationTransition(async () => {
      const result = await cancelRegistrationAction();

      if (!result.ok) {
        setActionError(result.error ?? 'Failed to cancel registration.');
        return;
      }

      setCancelOpen(false);
    });
  }

  function handleRestoreRegistration() {
    setActionError(null);

    startRegistrationTransition(async () => {
      const result = await restoreRegistrationAction();

      if (!result.ok) {
        setActionError(result.error ?? 'Failed to restore registration.');
      }
    });
  }

  return (
    <>
      <section
        aria-label="Registration"
        className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
      >
        <div className="p-5">
          <div className="flex items-center justify-between gap-3">
            <Image
              src={registration.attendeeAvatarUrl}
              alt={registration.attendeeName}
              width={42}
              height={42}
              className="size-[42px] shrink-0 rounded-full object-cover ring-1 ring-black/5"
            />
            <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-xs text-[var(--text-secondary)]">
              <span>Starting in</span>
              <span className="font-semibold tabular-nums text-[var(--accent-countdown)]">
                {scheduleStartsInLabel}
              </span>
            </div>
          </div>

          {registration.status === 'going' ? (
            <>
              <h2 className="mt-4 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                You&apos;re In
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {renderConfirmationMessage(
                  registration.confirmationMessage,
                  registration.attendeeEmail,
                )}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="/api/calendar"
                    download
                    className={cn(
                      buttonVariants({ variant: 'secondary' }),
                      'min-h-11 bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200 md:min-h-9',
                    )}
                  >
                    <CalendarPlus className="size-4" aria-hidden="true" />
                    <span>Add to Calendar</span>
                  </a>

                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label="Ticket QR Code"
                    title="Ticket QR Code"
                    onClick={() => setTicketOpen(true)}
                    className="min-h-11 min-w-11 bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200 md:min-h-9 md:min-w-9"
                  >
                    <QrCode className="size-4" aria-hidden="true" />
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label="Apple Wallet"
                    title="Apple Wallet"
                    onClick={() => setWalletOpen(true)}
                    className="min-h-11 min-w-11 bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200 md:min-h-9 md:min-w-9"
                  >
                    <Image
                      src="/images/apple-wallet.svg"
                      alt=""
                      width={20}
                      height={17}
                      className="h-[17px] w-[20px] object-contain"
                    />
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setInviteOpen(true)}
                  className="min-h-11 bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200 md:min-h-9"
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  <span>Invite a Friend</span>
                </Button>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                No longer able to attend? Notify the host by{' '}
                <button
                  type="button"
                  onClick={() => {
                    setActionError(null);
                    setCancelOpen(true);
                  }}
                  className="inline-flex min-h-11 items-center font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-2 transition-colors hover:text-neutral-950 hover:decoration-neutral-700 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0"
                >
                  canceling your registration
                </button>
                .
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-4 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                Registration Canceled
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Your registration for this event has been canceled. You can
                register again below if your plans change.
              </p>

              {actionError ? (
                <p
                  role="alert"
                  className="mt-3 text-xs font-medium text-red-700"
                >
                  {actionError}
                </p>
              ) : null}

              <div className="mt-4">
                <Button
                  type="button"
                  onClick={handleRestoreRegistration}
                  disabled={isRegistrationPending}
                  className="min-h-11 md:min-h-9"
                >
                  {isRegistrationPending ? 'Restoring...' : 'Register Again'}
                </Button>
              </div>
            </>
          )}
        </div>

        <div className="border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={handleOpenReminderDialog}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-black/[0.025] focus-visible:bg-black/[0.03] focus-visible:outline-none"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--text-primary)]">
                {registration.readiness.title}
              </span>
              <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                {optimisticSummary}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      <TicketPassModal
        open={ticketOpen}
        onOpenChange={setTicketOpen}
        ticket={ticket}
      />

      <Dialog open={walletOpen} onOpenChange={setWalletOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Apple Wallet Pass</DialogTitle>
              <DialogDescription className="mt-1">
                Your pass for {ticket.eventTitle} is ready for check-in.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close Apple Wallet dialog"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-neutral-100 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
            <p className="text-xs text-[var(--text-secondary)]">Pass holder</p>
            <p className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">
              {ticket.attendeeName}
            </p>
            <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
              {ticket.attendeeEmail}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWalletOpen(false)}
              className="min-h-11 md:min-h-9"
            >
              Close
            </Button>
            <Button
              type="button"
              onClick={() => {
                setWalletOpen(false);
                setTicketOpen(true);
              }}
              className="min-h-11 md:min-h-9"
            >
              View QR Code Pass
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),25rem)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Invite a Friend</DialogTitle>
              <DialogDescription className="mt-1">
                Send an invitation for {ticket.eventTitle}.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close invite dialog"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-neutral-100 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form action={inviteFormAction} noValidate className="mt-4 space-y-4">
            <div>
              <label
                htmlFor={inviteEmailId}
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Friend&apos;s email
              </label>
              <input
                id={inviteEmailId}
                name="email"
                type="email"
                autoComplete="email"
                placeholder="friend@example.com"
                aria-invalid={Boolean(inviteState.fieldError)}
                aria-describedby={
                  inviteState.fieldError ? inviteErrorId : undefined
                }
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-neutral-500 focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/15 focus:outline-none"
              />
              {inviteState.status === 'error' && inviteState.fieldError ? (
                <p
                  id={inviteErrorId}
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-700"
                >
                  {inviteState.fieldError}
                </p>
              ) : null}
            </div>

            {inviteState.status === 'success' && inviteState.message ? (
              <p
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
              >
                {inviteState.message}
              </p>
            ) : null}

            {registration.invitedEmails.length > 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Invited friends
                </p>
                <ul className="mt-1.5 space-y-1">
                  {registration.invitedEmails.map((email) => (
                    <li
                      key={email}
                      className="truncate text-xs text-[var(--text-primary)]"
                    >
                      {email}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setInviteOpen(false)}
                className="min-h-11 md:min-h-9"
              >
                Close
              </Button>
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

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Cancel Registration?</DialogTitle>
              <DialogDescription className="mt-1">
                Let the host know you can no longer attend {ticket.eventTitle}.
                You can register again if your plans change.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close cancel confirmation dialog"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-neutral-100 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          {actionError ? (
            <p role="alert" className="mt-3 text-xs font-medium text-red-700">
              {actionError}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelOpen(false)}
              className="min-h-11 md:min-h-9"
            >
              Keep Registration
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isRegistrationPending}
              className="min-h-11 md:min-h-9"
            >
              {isRegistrationPending
                ? 'Canceling...'
                : 'Confirm Cancellation'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Event Reminders</DialogTitle>
              <DialogDescription className="mt-1">
                Choose how you want to be reminded before the event.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close reminder preferences dialog"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-neutral-100 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form onSubmit={handleSaveReminder} className="mt-4 space-y-4">
            <fieldset className="space-y-2">
              <legend className="sr-only">Reminder channel</legend>
              {REMINDER_OPTIONS.map((option) => {
                const isSelected = selectedChannel === option.value;

                return (
                  <label
                    key={option.value}
                    className={cn(
                      'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                      isSelected
                        ? 'border-neutral-900 bg-[var(--surface-card)]'
                        : 'border-[var(--border-subtle)] bg-white hover:bg-neutral-50',
                    )}
                  >
                    <input
                      type="radio"
                      name="reminderChannel"
                      value={option.value}
                      checked={isSelected}
                      onChange={() => setSelectedChannel(option.value)}
                      className="mt-0.5 size-4 accent-neutral-900"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-[var(--text-primary)]">
                        {option.label}
                      </span>
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {option.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            {actionError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {actionError}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReminderOpen(false)}
                className="min-h-11 md:min-h-9"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isReminderPending}
                className="min-h-11 md:min-h-9"
              >
                {isReminderPending ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
