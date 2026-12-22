'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import type { SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderChannel } from '@/features/registration/actions';
import type { ReminderChannel } from '@/types/event';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderDialogProps {
  eventSlug: string;
  readinessTitle: string;
  readinessSummary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderDialog({
  eventSlug,
  readinessTitle,
  readinessSummary,
  reminderChannel,
}: ReminderDialogProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startUpdatingReminder] = useTransition();

  // The API summary ends with the saved channel; show the pending one in its place.
  const optimisticSummary = readinessSummary.endsWith(reminderChannel)
    ? readinessSummary.slice(0, -reminderChannel.length) + optimisticChannel
    : readinessSummary;

  function saveReminder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const selectedChannel = formData.get('reminderChannel') as ReminderChannel;
    setErrorMessage(null);
    setIsDialogOpen(false);

    startUpdatingReminder(async () => {
      setOptimisticChannel(selectedChannel);

      try {
        const updateResult = await updateReminderChannel(eventSlug, selectedChannel);
        if (updateResult.status === 'error') {
          setErrorMessage(updateResult.message);
        }
      } catch {
        setErrorMessage('Unable to update your reminder.');
      }
    });
  }

  return (
    <div className="-mx-0.5 mt-4 border-t border-subtle pt-3">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg py-1 text-left text-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-primary/70">
          <span>
            <span className="block leading-6 font-semibold">{readinessTitle}</span>
            <span className="block text-sm leading-6">{optimisticSummary}</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
        </DialogTrigger>

        <DialogContent>
          <form onSubmit={saveReminder}>
            <DialogTitle>Event Reminder</DialogTitle>
            <DialogDescription className="mt-1">
              Choose how you would like to be reminded.
            </DialogDescription>

            <div role="radiogroup" aria-label="Reminder channel" className="mt-4 flex flex-col gap-2">
              {REMINDER_CHANNELS.map((channel) => (
                <label
                  key={channel}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-subtle px-3 text-sm font-medium has-checked:border-primary has-focus-visible:ring-2 has-focus-visible:ring-primary/70"
                >
                  <input
                    type="radio"
                    name="reminderChannel"
                    value={channel}
                    defaultChecked={channel === optimisticChannel}
                    className="size-4 accent-primary outline-none"
                  />
                  {channel}
                </label>
              ))}
            </div>

            <Button type="submit" size="lg" className="mt-5 w-full">
              Save Reminder
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {errorMessage ? (
        <p role="alert" className="mt-1 text-sm text-danger">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
