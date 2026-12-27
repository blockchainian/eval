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
import type { ReminderChannel } from '@/types/event';
import { updateReminderChannel } from './actions';

interface ReminderChannelDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

const reminderChannelOptions: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderChannelDialog({
  title,
  summary,
  reminderChannel,
}: ReminderChannelDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const optimisticSummary = summary.replace(reminderChannel, optimisticChannel);

  function changeOpen() {
    setErrorMessage(null);
  }

  function selectReminderChannel(selectedChannel: ReminderChannel) {
    setErrorMessage(null);
    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const actionResult = await updateReminderChannel(selectedChannel);
      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
      }
    });
  }

  return (
    <Dialog onOpenChange={changeOpen}>
      <DialogTrigger className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg py-[17px] text-left outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-base leading-6 font-semibold text-tertiary">{title}</span>
          <span className="text-sm text-tertiary">{optimisticSummary}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-tertiary" />
      </DialogTrigger>

      <DialogContent>
        <div className="flex flex-col gap-3">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Choose how you would like to be reminded.</DialogDescription>

          {/* Channel options */}
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Reminder channel</legend>
            {reminderChannelOptions.map((channel) => (
              <label
                key={channel}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-subtle px-3 text-sm font-medium"
              >
                <input
                  type="radio"
                  name="reminder-channel"
                  checked={channel === optimisticChannel}
                  onChange={() => selectReminderChannel(channel)}
                  className="size-4 accent-neutral-900"
                />
                {channel}
              </label>
            ))}
          </fieldset>

          {errorMessage && (
            <p role="alert" className="text-sm text-red-700">
              {errorMessage}
            </p>
          )}

          <div className="flex justify-end">
            <DialogClose render={<Button className="max-md:h-11" />}>Done</DialogClose>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
