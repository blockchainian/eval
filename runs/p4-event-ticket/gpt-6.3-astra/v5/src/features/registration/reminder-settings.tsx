'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { changeReminder } from './actions';

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderSettings({ readiness }: { readiness: RegistrationReadiness }) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(readiness.reminderChannel);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [summary, setOptimisticSummary] = useOptimistic(readiness.summary);

  function saveReminder() {
    setError(null);
    startTransition(async () => {
      setOptimisticSummary(readiness.summary.replace(readiness.reminderChannel, selectedChannel));
      const failure = await changeReminder(selectedChannel);
      if (failure) {
        setError(failure);
        return;
      }

      setOpen(false);
    });
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setSelectedChannel(readiness.reminderChannel);
      setError(null);
    }
    setOpen(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        disabled={pending}
        className="flex w-full items-center justify-between gap-2 rounded-b-2xl border-t border-(--border-subtle) px-4 py-3.5 text-left transition-colors hover:bg-black/3 active:bg-black/5 lg:px-5"
      >
        <span>
          <span className="block font-semibold">{readiness.title}</span>
          <span className="text-[13px] text-(--text-secondary)">{summary}</span>
        </span>
        <ChevronRight size={18} className="text-(--text-secondary)" />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>{readiness.title}</DialogTitle>
        <fieldset disabled={pending} className="my-4 grid gap-2">
          <legend className="mb-2 text-sm text-(--text-secondary)">Reminder channel</legend>
          {channels.map((channel) => (
            <label
              key={channel}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-(--border-subtle) px-3 text-sm hover:bg-neutral-50 has-checked:bg-neutral-100"
            >
              <input
                type="radio"
                name="reminderChannel"
                value={channel}
                checked={selectedChannel === channel}
                onChange={() => setSelectedChannel(channel)}
                className="size-4 accent-neutral-900"
              />
              {channel}
            </label>
          ))}
        </fieldset>

        {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            Cancel
          </DialogClose>
          <Button size="lg" disabled={pending} onClick={saveReminder}>
            {pending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
