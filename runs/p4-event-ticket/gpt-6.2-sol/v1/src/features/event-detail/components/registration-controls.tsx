'use client';

import { ChevronRight, ListChecks } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Modal } from '@/components/ui/modal';
import { updateEvent } from '@/features/event-detail/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

export function RegistrationChange({ restore = false }: { restore?: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function change() {
    setError('');
    startTransition(async () => {
      const result = await updateEvent({ kind: restore ? 'restore' : 'cancel' });
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  if (restore) {
    return (
      <>
        <Button onClick={change} disabled={pending}>{pending ? 'Registering…' : 'Register Again'}</Button>
        {error && <p className="form-feedback" role="alert">{error}</p>}
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); setError(''); }}>
      <DialogTrigger className="inline-control">canceling your registration</DialogTrigger>.
      <DialogContent>
        <DialogTitle className="dialog-heading">Cancel registration?</DialogTitle>
        <DialogDescription className="dialog-description">Your spot will be released and your check-in ticket will be canceled.</DialogDescription>
        {error && <p className="form-feedback" role="alert">{error}</p>}
        <div className="confirm-actions">
          <DialogClose render={<Button variant="outline" />}>Keep Registration</DialogClose>
          <Button variant="destructive" onClick={change} disabled={pending}>{pending ? 'Canceling…' : 'Cancel Registration'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReadinessDialog({ readiness }: { readiness: RegistrationReadiness }) {
  const [channel, setChannel] = useOptimistic(readiness.reminderChannel);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const summary = channel === readiness.reminderChannel
    ? readiness.summary
    : readiness.summary.replace(new RegExp(readiness.reminderChannel + '$'), channel);

  function select(next: ReminderChannel) {
    setError('');
    startTransition(async () => {
      setChannel(next);
      const result = await updateEvent({ kind: 'remind', channel: next });
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <Modal
      title={readiness.title}
      description="Choose how you’d like to be reminded."
      triggerProps={{ className: 'readiness-trigger' }}
      trigger={
        <>
          <span className="readiness-icon"><ListChecks size={18} /></span>
          <span className="readiness-text"><strong>{readiness.title}</strong><small>{summary}</small></span>
          <ChevronRight size={17} />
        </>
      }
    >
      <fieldset className="reminder-options" disabled={pending}>
        <legend className="sr-only">Reminder channel</legend>
        {channels.map((option) => (
          <label key={option}>
            <input type="radio" name="reminder" checked={channel === option} onChange={() => select(option)} />
            {option}
          </label>
        ))}
      </fieldset>
      <p className="sr-only" role="status">{summary}</p>
      {error && <p className="form-feedback" role="alert">{error}</p>}
    </Modal>
  );
}
