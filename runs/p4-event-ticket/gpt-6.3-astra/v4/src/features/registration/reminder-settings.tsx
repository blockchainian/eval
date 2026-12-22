'use client';

import { useOptimistic, useState, useTransition, type FormEvent } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { RegistrationReadiness } from '@/types/event';
import { saveReminder } from './actions';

export function ReminderSettings({ readiness }: { readiness: RegistrationReadiness }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [summary, setSummary] = useOptimistic(readiness.summary);
  const [error, setError] = useState<string | null>(null);

  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const channel = String(new FormData(event.currentTarget).get('reminderChannel'));
    setOpen(false);
    setError(null);

    startTransition(async () => {
      setSummary(readiness.summary.replace(readiness.reminderChannel, channel));
      const failure = await saveReminder(channel);
      setError(failure);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        disabled={pending}
        className="flex w-full items-center justify-between gap-2 rounded-b-2xl border-t border-(--border-subtle) px-5 py-4 text-left transition-colors hover:bg-black/5 active:bg-black/10 sm:px-6"
      >
        <span>
          <span className="block font-semibold text-(--text-primary)">{readiness.title}</span>
          <span className="text-[13px]" aria-live="polite">{summary}</span>
        </span>
        <ChevronRight size={18} />
      </DialogTrigger>
      {error && <p role="alert" className="px-5 pb-4 text-red-700">{error}</p>}

      <DialogContent>
        <DialogTitle>{readiness.title}</DialogTitle>
        <form onSubmit={update} className="mt-4 space-y-4 text-sm">
          <label className="block">
            Reminder channel
            <select
              className="mt-1 block h-11 w-full rounded-lg border border-black/20 px-3 text-base"
              name="reminderChannel"
              defaultValue={readiness.reminderChannel}
            >
              <option>Email</option>
              <option>SMS</option>
              <option>None</option>
            </select>
          </label>

          <div className="flex justify-end gap-2">
            <DialogClose className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Cancel</DialogClose>
            <Button size="lg" type="submit" disabled={pending}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
