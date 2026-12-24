'use client';

import { ChevronRight } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { setReminder } from '@/features/event/actions';
import type { ReminderChannel } from '@/types/event';

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({
  slug,
  title,
  summary,
  reminderChannel,
}: {
  slug: string;
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(reminderChannel);
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const summaryId = useId();

  const visibleSummary = optimisticChannel === reminderChannel || !summary.endsWith(reminderChannel)
    ? summary
    : summary.slice(0, -reminderChannel.length) + optimisticChannel;

  function updateOpen(nextOpen: boolean) {
    if (nextOpen) {
      setSelectedChannel(optimisticChannel);
      setError(undefined);
    }
    setOpen(nextOpen);
  }

  function saveReminder() {
    setError(undefined);
    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await setReminder(slug, selectedChannel);
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={updateOpen}>
      <DialogTrigger
        disabled={pending}
        aria-label={title}
        aria-describedby={summaryId}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md text-left text-[var(--text-secondary)]"
      >
        <span>
          <span className="block font-semibold">{title}</span>
          <span id={summaryId} className="mt-0.5 block text-sm">{visibleSummary}</span>
        </span>
        <ChevronRight size={16} className="shrink-0" aria-hidden="true" />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Reminder Channel</DialogTitle>
        <form onSubmit={(event) => {
          event.preventDefault();
          saveReminder();
        }}>
          <fieldset disabled={pending} className="mt-4 grid gap-2">
            <legend className="sr-only">Reminder channel</legend>
            {reminderChannels.map((channel) => (
              <label key={channel} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-neutral-300 px-3 text-sm">
                <input
                  type="radio"
                  name="reminderChannel"
                  value={channel}
                  checked={selectedChannel === channel}
                  onChange={() => setSelectedChannel(channel)}
                  className="accent-neutral-900"
                />
                {channel}
              </label>
            ))}
          </fieldset>
          {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose render={<Button variant="secondary" size="lg" />} disabled={pending}>Close</DialogClose>
            <Button type="submit" size="lg" disabled={pending}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
