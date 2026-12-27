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
import { updateReminderAction } from '@/features/registration/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

type ReminderDialogProps = Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [optimisticReminderChannel, setOptimisticReminderChannel] = useOptimistic(reminderChannel);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [, startTransition] = useTransition();
  const optimisticSummary = summary.replace(reminderChannel, optimisticReminderChannel);

  function selectReminderChannel(nextReminderChannel: ReminderChannel) {
    startTransition(async () => {
      setOptimisticReminderChannel(nextReminderChannel);
      const reminderResult = await updateReminderAction(nextReminderChannel);

      startTransition(() => {
        setErrorMessage(reminderResult.errorMessage);
      });
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="group -mb-[19px] mt-4 flex w-full cursor-pointer items-center justify-between gap-4 border-t border-[#ebebed] pt-4 pb-[17px] text-left text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/60">
        <span className="min-w-0">
          <span className="block leading-6 font-medium group-hover:text-secondary">{title}</span>
          <span className="mt-0.5 block text-sm leading-[21px]">{optimisticSummary}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded.
        </DialogDescription>

        <fieldset className="mt-4 flex flex-col gap-2">
          <legend className="sr-only">Reminder channel</legend>
          {REMINDER_CHANNELS.map((channel) => (
            <label
              key={channel}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg bg-control px-3 text-sm font-medium text-primary has-focus-visible:ring-2 has-focus-visible:ring-neutral-900/60"
            >
              <input
                type="radio"
                name="reminderChannel"
                value={channel}
                checked={optimisticReminderChannel === channel}
                onChange={() => selectReminderChannel(channel)}
                className="size-4 accent-neutral-900 outline-none"
              />
              {channel}
            </label>
          ))}
        </fieldset>

        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <DialogClose render={<Button className="mt-4 w-full" />}>Done</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
