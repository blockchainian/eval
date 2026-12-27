'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderChannel } from '@/features/registration/registration-actions';
import type { ReminderChannel } from '@/types/event';

interface ReminderChannelDialogProps {
  readinessTitle: string;
  readinessSummary: string;
  reminderChannel: ReminderChannel;
}

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderChannelDialog({
  readinessTitle,
  readinessSummary,
  reminderChannel,
}: ReminderChannelDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startReminderUpdate] = useTransition();

  // The API summary ends with the saved channel, so swap it while the write is pending.
  const optimisticSummary = readinessSummary.replace(reminderChannel, optimisticChannel);

  function handleSelectChannel(selectedChannel: ReminderChannel) {
    startReminderUpdate(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await updateReminderChannel(selectedChannel);
      setErrorMessage(result.ok ? null : result.error);
    });
  }

  return (
    <Dialog onOpenChange={() => setErrorMessage(null)}>
      <DialogTrigger className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-b-xl px-0.5 py-[18px] text-left outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40">
        <span className="min-w-0">
          <span className="block text-base leading-6 font-semibold text-(--text-tertiary)">
            {readinessTitle}
          </span>
          <span className="block text-sm leading-5 text-(--text-tertiary)">{optimisticSummary}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-(--text-tertiary)" aria-hidden />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Reminder Preference</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how we remind you before the event.
        </DialogDescription>

        <fieldset className="mt-3 flex flex-col gap-2">
          <legend className="sr-only">Reminder channel</legend>
          {reminderChannels.map((channel) => (
            <label key={channel} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                type="radio"
                name="reminderChannel"
                className="size-4 accent-neutral-900"
                checked={optimisticChannel === channel}
                onChange={() => handleSelectChannel(channel)}
              />
              {channel}
            </label>
          ))}
        </fieldset>

        {errorMessage && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <DialogClose render={<Button variant="secondary" size="lg" />}>Done</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
