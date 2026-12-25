'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition, type SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { changeReminderChannel } from '@/features/registration/actions';
import { reminderChannels, reminderChannelSchema } from '@/features/registration/schemas';
import type { ReminderChannel } from '@/types/event';

interface ReminderSettingsProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderSettings({ title, summary, reminderChannel }: ReminderSettingsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startSaving] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const optimisticSummary = summary.replace(reminderChannel, optimisticChannel);

  function handleSaveReminder(submitEvent: SubmitEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const formData = new FormData(submitEvent.currentTarget);
    const selection = reminderChannelSchema.safeParse(formData.get('reminderChannel'));
    if (!selection.success) {
      setErrorMessage(selection.error.issues[0].message);
      return;
    }

    setErrorMessage(null);
    setIsOpen(false);
    startSaving(async () => {
      setOptimisticChannel(selection.data);
      const result = await changeReminderChannel(selection.data);
      if (!result.ok) {
        setErrorMessage(result.message);
      }
    });
  }

  return (
    <div className="border-t border-hairline">
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors outline-none hover:bg-control/60 focus-visible:ring-2 focus-visible:ring-neutral-900/70 focus-visible:ring-inset active:bg-control">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-ink">{title}</span>
            <span className="block text-sm text-ink-secondary">{optimisticSummary}</span>
          </span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-secondary" />
        </DialogTrigger>

        <DialogContent>
          <DialogHeader>
            <DialogTitle>Event Reminders</DialogTitle>
          </DialogHeader>
          <DialogDescription>Choose how you want to be reminded.</DialogDescription>

          <form onSubmit={handleSaveReminder} className="mt-4 space-y-4">
            <fieldset className="space-y-2">
              <legend className="sr-only">Reminder channel</legend>
              {reminderChannels.map((channel) => (
                <label
                  key={channel}
                  className="flex min-h-11 cursor-pointer items-center justify-between rounded-lg border border-hairline px-3 text-sm font-medium text-ink transition-colors hover:bg-neutral-50 has-checked:border-neutral-900 has-checked:bg-neutral-50 has-focus-visible:ring-2 has-focus-visible:ring-neutral-900/70"
                >
                  {channel}
                  <input
                    type="radio"
                    name="reminderChannel"
                    value={channel}
                    defaultChecked={channel === optimisticChannel}
                    className="size-4 accent-neutral-900 outline-none"
                  />
                </label>
              ))}
            </fieldset>
            <Button type="submit" className="w-full">
              Save Reminder
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {errorMessage && (
        <p role="alert" className="px-4 pb-3 text-sm text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
