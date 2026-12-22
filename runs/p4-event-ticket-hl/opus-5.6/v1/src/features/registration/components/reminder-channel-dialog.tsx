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
import { updateReminderChannelAction } from '@/features/registration/actions';
import type { ReminderChannel } from '@/types/event';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderChannelDialogProps {
  eventSlug: string;
  readinessTitle: string;
  readinessSummary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderChannelDialog({
  eventSlug,
  readinessTitle,
  readinessSummary,
  reminderChannel,
}: ReminderChannelDialogProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [, startReminderTransition] = useTransition();

  const optimisticSummary = readinessSummary.replace(
    `Reminder: ${reminderChannel}`,
    `Reminder: ${optimisticChannel}`,
  );

  function submitReminderChannel(formData: FormData) {
    const selectedChannel = formData.get('reminderChannel') as ReminderChannel;
    setErrorMessage(null);
    setIsDialogOpen(false);

    startReminderTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await updateReminderChannelAction({
        eventSlug,
        reminderChannel: selectedChannel,
      });

      if (result.status === 'error') {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  return (
    <div className="mt-3 border-t border-subtle pt-3 lg:mt-4 lg:pt-4">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger className="group flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-left text-tertiary outline-offset-4">
          <span className="min-w-0">
            <span className="block text-base/6 font-semibold">{readinessTitle}</span>
            <span className="block text-sm/6">{optimisticSummary}</span>
          </span>
          <ChevronRight aria-hidden className="size-4 shrink-0 group-hover:text-primary" />
        </DialogTrigger>

        <DialogContent>
          <DialogTitle>Event Reminder</DialogTitle>
          <DialogDescription className="mt-1">
            Choose how you want to be reminded.
          </DialogDescription>

          <form
            onSubmit={(submitEvent) => {
              submitEvent.preventDefault();
              submitReminderChannel(new FormData(submitEvent.currentTarget));
            }}
            className="mt-4 grid gap-4"
          >
            <fieldset className="grid gap-2">
              <legend className="sr-only">Reminder channel</legend>
              {REMINDER_CHANNELS.map((channel) => (
                <label
                  key={channel}
                  className="flex h-11 cursor-pointer items-center gap-3 rounded-lg border border-subtle px-3 text-sm font-medium has-checked:border-primary has-checked:bg-card has-focus-visible:ring-2 has-focus-visible:ring-neutral-900/70"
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
            </fieldset>

            <div className="grid grid-cols-2 gap-2">
              <DialogClose render={<Button variant="soft" size="lg" />}>Cancel</DialogClose>
              <Button type="submit" size="lg">
                Save Reminder
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
