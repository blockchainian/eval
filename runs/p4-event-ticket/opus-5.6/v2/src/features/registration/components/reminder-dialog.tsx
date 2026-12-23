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
import { updateReminderChannel } from '@/features/registration/actions/update-reminder-channel';
import { REMINDER_CHANNELS } from '@/features/registration/reminder-channels';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

type ReminderDialogProps = Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimisticReminder, setOptimisticChannel] = useOptimistic(
    { reminderChannel, summary },
    (current, nextChannel: ReminderChannel) => ({
      reminderChannel: nextChannel,
      summary: current.summary.replace(
        `Reminder: ${current.reminderChannel}`,
        `Reminder: ${nextChannel}`,
      ),
    }),
  );

  function saveReminder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const selectedChannel = formData.get('reminderChannel') as ReminderChannel;

    setErrorMessage(null);
    setIsOpen(false);

    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await updateReminderChannel(selectedChannel);

      if (result.status === 'error') {
        setErrorMessage(result.message);
        setIsOpen(true);
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-b-2xl border-t border-subtle px-4 py-3 text-left transition-colors outline-none hover:bg-control focus-visible:ring-2 focus-visible:ring-neutral-900/50 focus-visible:ring-inset active:bg-control">
        <span className="min-w-0">
          <span className="block text-sm font-medium">{title}</span>
          <span className="block text-sm text-secondary">{optimisticReminder.summary}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-secondary" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Event Reminders</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before the event.
        </DialogDescription>

        <form onSubmit={saveReminder} className="mt-4 flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_CHANNELS.map((channel) => (
              <label
                key={channel}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-neutral-300 px-3 text-sm font-medium transition-colors hover:bg-card has-checked:border-neutral-900 has-checked:bg-card"
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={channel}
                  defaultChecked={channel === optimisticReminder.reminderChannel}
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

          <Button type="submit" size="lg">
            Save
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
