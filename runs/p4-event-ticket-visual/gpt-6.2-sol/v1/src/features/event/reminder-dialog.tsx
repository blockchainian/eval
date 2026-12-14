'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { setReminder } from '@/features/event/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({ slug, readiness }: { slug: string; readiness: RegistrationReadiness }) {
  const [channel, showChannel] = useOptimistic(readiness.reminderChannel);
  const [selected, setSelected] = useState(channel);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function changeOpen(next: boolean) {
    if (next) {
      setSelected(channel);
      setError(null);
    }

    setOpen(next);
  }

  function save() {
    startTransition(async () => {
      showChannel(selected);
      const result = await setReminder(slug, selected);

      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger className="reminder-trigger">
        <span>
          <strong>{readiness.title}</strong>
          <span>{readiness.summary.replace(/(Reminder: ).*$/, `$1${channel}`)}</span>
        </span>
        <ChevronRight size={16} aria-hidden />
      </DialogTrigger>
      <DialogContent className="form-dialog">
        <DialogTitle>{readiness.title}</DialogTitle>
        <form onSubmit={(event) => { event.preventDefault(); save(); }}>
          <fieldset>
            <legend>Reminder channel</legend>
            {channels.map((option) => (
              <label className="reminder-option" key={option}>
                <input
                  type="radio"
                  name="reminder"
                  value={option}
                  checked={selected === option}
                  onChange={() => setSelected(option)}
                  disabled={pending}
                />
                {option}
              </label>
            ))}
          </fieldset>
          {error && <p className="dialog-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
            <Button type="submit" disabled={pending}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
