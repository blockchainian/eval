'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Check, ChevronRight, UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { RegistrationReadiness } from '@/types/event';
import { setRegistration, setReminder, setSubscription } from './actions';

function useUpdate<T>(current: T, save: (value: T) => Promise<{ error?: string }>) {
  const [value, setValue] = useOptimistic(current);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  function update(next: T) {
    setError(undefined);
    start(async () => {
      setValue(next);
      try {
        const result = await save(next);
        setError(result.error);
      } catch {
        setError('Could not save changes. Please try again.');
      }
    });
  }

  return { value, pending, update, error };
}

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const { value, pending, update, error } = useUpdate(subscribed, setSubscription);
  const Icon = value ? UserRoundCheck : UserRoundPlus;

  return (
    <div>
      <button className="subscribe" aria-label="Subscribe" aria-pressed={value}
        disabled={pending} onClick={() => update(!value)}>
        <Icon size={16} />
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [open, setOpen] = useState(false);
  const { value, pending, update, error } = useUpdate(readiness.reminderChannel, setReminder);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="readiness" disabled={pending}>
        <span><strong>{readiness.title}</strong>{readiness.summary.replace(readiness.reminderChannel, value)}</span>
        <ChevronRight size={16} />
      </DialogTrigger>
      {error && <p role="alert">{error}</p>}
      <DialogContent>
        <DialogTitle>{readiness.title}</DialogTitle>
        <DialogDescription>Choose how to receive reminders.</DialogDescription>
        <div className="mt-4 grid gap-2">
          {(['Email', 'SMS', 'None'] as const).map(channel => (
            <Button key={channel} size="lg" variant="secondary" aria-pressed={channel === value}
              onClick={() => {
                setOpen(false);
                update(channel);
              }}>
              {channel}{value === channel && <Check size={16} />}
            </Button>
          ))}
          <DialogClose className="h-11">Close</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ChangeRegistration({ cancelled }: { cancelled: boolean }) {
  const { pending, update, error } = useUpdate(cancelled ? 'cancelled' : 'going', setRegistration);

  return (
    <div className="change-registration">
      {cancelled ? (
        <Button size="lg" disabled={pending} onClick={() => update('going')}>Register Again</Button>
      ) : (
        <Dialog>
          No longer able to attend? Notify the host by{' '}
          <DialogTrigger disabled={pending}>canceling your registration</DialogTrigger>.
          <DialogContent>
            <DialogTitle>Cancel your registration?</DialogTitle>
            <DialogDescription>The host will be notified and your ticket will be cancelled.</DialogDescription>
            <div className="mt-4 grid gap-2">
              <DialogClose className="h-11">Keep Registration</DialogClose>
              <DialogClose className="h-11 rounded-lg bg-red-700 text-white"
                onClick={() => update('cancelled')}>Cancel Registration</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
