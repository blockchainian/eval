'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { updateEvent } from '@/features/event/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({ readiness }: { readiness: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'> }) {
  const [open, setOpen] = useState(false);
  const [channel, chooseChannel] = useState(readiness.reminderChannel);
  const [optimistic, setOptimistic] = useOptimistic(readiness.reminderChannel);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function changeOpen(next: boolean) {
    if (!pending) {
      setOpen(next);
      if (next) {
        chooseChannel(readiness.reminderChannel);
        setError(null);
      }
    }
  }

  function save() {
    startTransition(async () => {
      setError(null);
      setOptimistic(channel);
      const result = await updateEvent({ kind: 'reminder', value: channel });
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  const summary = readiness.summary.endsWith(readiness.reminderChannel)
    ? readiness.summary.slice(0, -readiness.reminderChannel.length) + optimistic
    : readiness.summary;

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger className="readiness">
        <span><strong>{readiness.title}</strong><span>{summary}</span></span><ChevronRight size={16} />
      </DialogTrigger>
      <DialogContent className="form-dialog">
        <DialogTitle>Reminder Preferences</DialogTitle>
        <form onSubmit={(event) => { event.preventDefault(); save(); }}>
          <fieldset className="reminder-options" disabled={pending}>
            <legend>Reminder channel</legend>
            {channels.map((option) => (
              <label key={option}><input type="radio" name="channel" value={option} checked={channel === option} onChange={() => chooseChannel(option)} /> {option}</label>
            ))}
          </fieldset>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="dialog-actions">
            <DialogClose className={buttonVariants({ variant: 'ghost' })} disabled={pending}>Cancel</DialogClose>
            <Button type="submit" disabled={pending}>Save Reminder</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
