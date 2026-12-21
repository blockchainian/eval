'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { ChevronRight } from 'lucide-react';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { setRegistration, setReminder } from './actions';

export function ReminderDialog({ title, summary, reminderChannel }: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>) {
  const [channel, updateChannel] = useOptimistic(reminderChannel);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function select(next: ReminderChannel) {
    setError(null);
    startTransition(async () => {
      updateChannel(next);
      const result = await setReminder(next);
      setError(result.error);
      if (!result.error) {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) {
        setError(null);
      }
      setOpen(next);
    }}>
      <DialogTrigger className="readiness">
        <span>
          <strong>{title}</strong>
          <span>{summary.replace(reminderChannel, channel)}</span>
        </span>
        <ChevronRight size={16} aria-hidden="true" />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Reminder Channel</DialogTitle>
        <DialogDescription>Choose how to receive your event reminder.</DialogDescription>
        <div className="reminder-options">
          {(['Email', 'SMS', 'None'] as const).map((option) => (
            <Button key={option} size="lg" variant={channel === option ? 'default' : 'secondary'}
              aria-pressed={channel === option} disabled={pending} onClick={() => select(option)}>
              {option}
            </Button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

export function RegistrationControl({ status }: { status: 'going' | 'cancelled' }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function changeRegistration(next: typeof status) {
    setError(null);
    startTransition(async () => {
      const result = await setRegistration(next);
      setError(result.error);
      if (!result.error) {
        setOpen(false);
      }
    });
  }

  if (status === 'cancelled') {
    return (
      <div className="restore-registration">
        <Button size="lg" disabled={pending} onClick={() => changeRegistration('going')}>Register Again</Button>
        {error && <p role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <p className="cancel-copy">
      No longer able to attend? Notify the host by{' '}
      <Dialog open={open} onOpenChange={(next) => {
        if (next) {
          setError(null);
        }
        setOpen(next);
      }}>
        <DialogTrigger className="cancel-trigger">canceling your registration</DialogTrigger>
        <DialogContent>
          <DialogTitle>Cancel Registration?</DialogTitle>
          <DialogDescription>Your ticket will no longer be valid for check-in.</DialogDescription>
          {error && <p role="alert">{error}</p>}
          <div className="dialog-actions">
            <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Keep Registration</DialogClose>
            <Button size="lg" variant="destructive" disabled={pending} onClick={() => changeRegistration('cancelled')}>Cancel Registration</Button>
          </div>
        </DialogContent>
      </Dialog>.
    </p>
  );
}
