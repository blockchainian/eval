'use client';

import { ChevronRight } from 'lucide-react';
import { type FormEvent, useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { changeReminderChannel } from '@/features/registration/actions';
import type { ReminderChannel } from '@/types/event';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({
  title,
  summary,
  reminderChannel,
}: {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(reminderChannel);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const [optimisticReminder, setOptimisticReminder] = useOptimistic({
    summary,
    reminderChannel,
  });

  function changeOpen(nextIsOpen: boolean) {
    if (nextIsOpen) {
      setSelectedChannel(optimisticReminder.reminderChannel);
      setErrorMessage(null);
    }
    setIsOpen(nextIsOpen);
  }

  function saveReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsOpen(false);
    startSaving(async () => {
      setOptimisticReminder({
        summary: summary.replace(reminderChannel, selectedChannel),
        reminderChannel: selectedChannel,
      });

      const result = await changeReminderChannel(selectedChannel);
      if (!result.ok) {
        setErrorMessage(result.error);
        setIsOpen(true);
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-4 py-3 text-left transition-colors hover:bg-[var(--surface-control)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:ring-inset motion-reduce:transition-none">
        <span className="min-w-0">
          <span className="block text-sm font-medium">{title}</span>
          <span className="block text-xs text-[var(--text-secondary)]">
            {optimisticReminder.summary}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-[var(--text-secondary)]" />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Event Reminder</DialogTitle>
        <form noValidate onSubmit={saveReminder} className="mt-3 flex flex-col gap-3">
          <div role="radiogroup" aria-label="Reminder channel" className="flex flex-col gap-2">
            {REMINDER_CHANNELS.map((channel) => (
              <label key={channel} className="flex min-h-11 items-center gap-3 text-sm">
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
          </div>

          {errorMessage && (
            <p role="alert" className="text-sm text-red-700">
              {errorMessage}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <DialogClose render={<Button variant="ghost" className="max-md:h-11" />}>
              Close
            </DialogClose>
            <Button type="submit" disabled={isSaving} className="max-md:h-11">
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
