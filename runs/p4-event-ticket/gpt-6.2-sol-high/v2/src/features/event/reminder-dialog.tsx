'use client';

import { ChevronRight, ListChecks } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogHeading } from '@/components/ui/dialog-heading';
import { setReminder } from '@/features/event/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

type Readiness = Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;

export function ReminderDialog({ title, summary, reminderChannel }: Readiness) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(reminderChannel);
  const [error, setError] = useState('');
  const [optimistic, showReminder] = useOptimistic(summary);
  const [pending, startTransition] = useTransition();

  function changeOpen(next: boolean) {
    if (next) {
      setSelected(reminderChannel);
      setError('');
    }

    setOpen(next);
  }

  function saveReminder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    startTransition(async () => {
      if (summary.endsWith(reminderChannel)) {
        showReminder(summary.slice(0, -reminderChannel.length) + selected);
      }

      const result = await setReminder(selected);
      if (result.ok) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger className="readiness-trigger">
        <span className="readiness-icon"><ListChecks size={19} aria-hidden="true" /></span>
        <span className="readiness-text">
          <strong>{title}</strong>
          <span aria-live="polite">{optimistic}</span>
        </span>
        <ChevronRight className="readiness-chevron" size={18} aria-hidden="true" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeading title={title} description="Choose how you’d like to be reminded about this event." />
        <form className="dialog-form" onSubmit={saveReminder}>
          <fieldset className="reminder-options" disabled={pending}>
            <legend className="sr-only">Reminder channel</legend>
            {channels.map((channel) => (
              <label key={channel}>
                <input
                  type="radio"
                  name="reminderChannel"
                  value={channel}
                  checked={selected === channel}
                  onChange={() => setSelected(channel)}
                />
                {channel}
              </label>
            ))}
          </fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? 'Saving…' : 'Save Reminder'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
