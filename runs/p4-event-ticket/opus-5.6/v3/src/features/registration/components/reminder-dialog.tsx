'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition, type SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ReminderChannel } from '@/types/event';
import { updateReminderChannel } from '@/features/registration/actions';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [isPending, startTransition] = useTransition();
  const optimisticSummary = summary.replace(reminderChannel, optimisticChannel);

  function saveReminderChannel(submitEvent: SubmitEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const formData = new FormData(submitEvent.currentTarget);
    const selectedChannel = formData.get('reminderChannel') as ReminderChannel;

    setIsDialogOpen(false);
    setErrorMessage(undefined);
    startTransition(async () => {
      setOptimisticChannel(selectedChannel);

      let failureMessage: string | undefined;
      try {
        const actionState = await updateReminderChannel(selectedChannel);
        failureMessage = actionState.status === 'error' ? actionState.message : undefined;
      } catch {
        failureMessage = 'Something went wrong. Please try again.';
      }

      startTransition(() => setErrorMessage(failureMessage));
    });
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger
        disabled={isPending}
        className="flex w-full items-center justify-between gap-4 rounded-lg text-left tracking-[-0.019em] text-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/60"
      >
        <span>
          <span className="block text-base font-medium">{title}</span>
          <span className="mt-0.5 block text-sm/[21px]">{optimisticSummary}</span>
        </span>
        <ChevronRight aria-hidden className="mr-0.5 size-4 shrink-0 text-icon-muted" />
      </DialogTrigger>

      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {errorMessage}
        </p>
      )}

      <DialogContent>
        <DialogTitle>Event Reminder</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how we should remind you before the event starts.
        </DialogDescription>

        <form onSubmit={saveReminderChannel} className="mt-4 flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_CHANNELS.map((channel) => (
              <label
                key={channel}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-neutral-300 bg-white px-3 text-base has-checked:border-neutral-900 has-focus-visible:ring-2 has-focus-visible:ring-neutral-900/60"
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={channel}
                  defaultChecked={channel === optimisticChannel}
                  className="size-4 accent-neutral-900 outline-none"
                />
                {channel}
              </label>
            ))}
          </fieldset>

          <Button type="submit" size="lg">
            Save Reminder
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
