'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Check, ChevronRight, ListChecks, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { mutateEvent } from './actions';

export function ChangeRegistration({ going }: { going: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function changeStatus() {
    startTransition(async () => {
      const result = await mutateEvent({ type: going ? 'cancel' : 'restore' });
      setError(result.error);
    });
  }

  const feedback = error && <p role="alert">{error}</p>;

  if (!going) {
    return (
      <>
        <button className="control primary mt-4" disabled={pending} onClick={changeStatus}>Register Again</button>
        {feedback}
      </>
    );
  }

  return (
    <Dialog>
      <DialogTrigger className="cancel-link">canceling your registration</DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="my-4">Your host will be notified and your ticket will be canceled.</DialogDescription>
        {feedback}
        <div className="flex flex-col gap-2">
          <button className="control destructive" disabled={pending} onClick={changeStatus}>Cancel Registration</button>
          <DialogClose className="control">Keep Registration</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [channel, setChannel] = useOptimistic(readiness.reminderChannel);
  const [error, setError] = useState<string>();

  function select(next: ReminderChannel) {
    startTransition(async () => {
      setChannel(next);
      const result = await mutateEvent({ type: 'reminder', channel: next });
      setError(result.error);
      if (!result.error) {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="ready">
        <ListChecks size={22} />
        <span>
          <strong>{readiness.title}</strong>
          <span aria-live="polite">{readiness.summary.replace(readiness.reminderChannel, channel)}</span>
        </span>
        <ChevronRight size={19} className="ml-auto" />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Event Reminder</DialogTitle>
        <DialogClose className="close" aria-label="Close"><X size={18} /></DialogClose>
        <div className="mt-5 grid gap-2">
          {channels.map(option => (
            <button key={option} disabled={pending} className="control justify-between"
              onClick={() => select(option)} aria-pressed={option === channel}>
              {option}{option === channel && <Check size={18} />}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
