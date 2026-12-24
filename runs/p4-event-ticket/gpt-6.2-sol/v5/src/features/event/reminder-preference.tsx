'use client';

import { ChevronRight, CircleCheck } from 'lucide-react';
import { type FormEvent, useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { setReminder } from '@/features/event/event-actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

export function ReminderPreference({ slug, readiness }: {
  slug: string;
  readiness: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;
}) {
  const [open, setOpen] = useState(false);
  const [channel, showChannel] = useOptimistic(readiness.reminderChannel);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const summary = channel === readiness.reminderChannel
    ? readiness.summary
    : readiness.summary.replace(`Reminder: ${readiness.reminderChannel}`, `Reminder: ${channel}`);

  function savePreference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextChannel = new FormData(event.currentTarget).get('reminderChannel') as ReminderChannel;

    setOpen(false);
    startTransition(async () => {
      setError(undefined);
      showChannel(nextChannel);
      const result = await setReminder(slug, nextChannel);
      setError(result.error);
    });
  }

  return (
    <div className="border-t border-(--border-subtle)">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          aria-disabled={pending}
          className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-(--surface-control) focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-5"
        >
          <CircleCheck size={19} className="shrink-0 text-(--text-secondary)" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{readiness.title}</span>
            <span className="block text-xs text-(--text-secondary)">{summary}</span>
          </span>
          <ChevronRight size={17} className="shrink-0 text-(--text-secondary)" aria-hidden="true" />
        </DialogTrigger>

        <DialogContent>
          <DialogTitle>{readiness.title}</DialogTitle>
          <form onSubmit={savePreference} className="mt-4 grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium">
              Reminder Channel
              <select name="reminderChannel" defaultValue={channel} className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm">
                <option>Email</option>
                <option>SMS</option>
                <option>None</option>
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button size="lg" variant="ghost" />}>Close</DialogClose>
              <Button type="submit" size="lg" disabled={pending}>Save Preference</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {error && <p role="alert" className="px-4 pb-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
