'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Bell, BellCheck, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CloseDialogButton, Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { changeRegistration, changeReminder, changeSubscription } from './event-actions';

export function SubscriptionToggle({ subscribed }: { subscribed: boolean }) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function toggle() {
    const nextSubscription = !optimisticSubscribed;

    startTransition(async () => {
      setError('');
      setOptimisticSubscribed(nextSubscription);
      const result = await changeSubscription(nextSubscription);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="ml-auto shrink-0">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        className="rounded-full max-md:size-11"
        aria-label={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        aria-pressed={optimisticSubscribed}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        disabled={pending}
        onClick={toggle}
      >
        {optimisticSubscribed ? <BellCheck size={17} /> : <Bell size={17} />}
      </Button>
      {error && <p className="mt-1 max-w-32 text-xs text-red-700" role="alert">{error}</p>}
    </div>
  );
}

export function ReminderDialog({ title, summary, reminderChannel }: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(reminderChannel);
  const [optimisticSummary, setOptimisticSummary] = useOptimistic(summary);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function saveReminder() {
    startTransition(async () => {
      setError('');
      const currentChannel = summary.lastIndexOf(reminderChannel);
      if (currentChannel >= 0) {
        setOptimisticSummary(
          summary.slice(0, currentChannel) + selectedChannel + summary.slice(currentChannel + reminderChannel.length),
        );
      }
      const result = await changeReminder(selectedChannel);
      if (result.ok) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (nextOpen) {
        setSelectedChannel(reminderChannel);
        setError('');
      }
      setOpen(nextOpen);
    }}>
      <DialogTrigger className="flex w-full items-center justify-between gap-3 rounded-b-xl px-4 py-3 text-left transition-colors hover:bg-black/5 sm:px-5">
        <span>
          <span className="block text-sm font-semibold">{title}</span>
          <span className="block text-sm text-[var(--text-secondary)]">{optimisticSummary}</span>
        </span>
        <ChevronRight size={17} className="shrink-0 text-[var(--text-secondary)]" />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Reminder Preferences</DialogTitle>
        <CloseDialogButton />
        <form action={saveReminder} className="mt-4 grid gap-3">
          <label className="grid gap-1.5 text-sm font-medium">
            Reminder Channel
            <select
              className="min-h-11 rounded-lg border border-neutral-400 px-3"
              value={selectedChannel}
              onChange={(event) => setSelectedChannel(event.target.value as ReminderChannel)}
            >
              <option>Email</option>
              <option>SMS</option>
              <option>None</option>
            </select>
          </label>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <Button type="submit" size="lg" disabled={pending}>Save Reminder</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CancelRegistrationDialog() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function cancelRegistration() {
    startTransition(async () => {
      const result = await changeRegistration('cancelled');
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog onOpenChange={(open) => { if (open) { setError(''); } }}>
      <DialogTrigger className="inline-flex min-h-9 items-center rounded text-left font-medium underline underline-offset-2 hover:text-neutral-950 max-md:min-h-11">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="pr-10">Cancel Registration?</DialogTitle>
        <CloseDialogButton />
        <DialogDescription className="mt-3">The host will be notified that you can no longer attend.</DialogDescription>
        {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
        <Button variant="destructive" size="lg" className="mt-4 w-full" disabled={pending} onClick={cancelRegistration}>
          Cancel Registration
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function RegisterAgainButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function restoreRegistration() {
    startTransition(async () => {
      setError('');
      const result = await changeRegistration('going');
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <Button size="lg" disabled={pending} onClick={restoreRegistration}>Register Again</Button>
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
    </>
  );
}
