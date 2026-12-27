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
import { settleAction } from '@/lib/actions/settle-action';
import type { ReminderChannel } from '@/types/event';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const optimisticSummary = summary.replace(
    `Reminder: ${reminderChannel}`,
    `Reminder: ${optimisticChannel}`,
  );

  function toggleDialog(nextIsOpen: boolean) {
    setIsOpen(nextIsOpen);
    setErrorMessage(null);
  }

  function saveReminderChannel(formData: FormData) {
    const selectedChannel = formData.get('reminderChannel') as ReminderChannel;

    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await settleAction(updateReminderChannelAction(selectedChannel));

      // State updates after an await need their own transition to stay in sync.
      startTransition(() => {
        if (result.status === 'error') {
          setErrorMessage(result.message);
        } else {
          setIsOpen(false);
        }
      });
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={toggleDialog}>
      <DialogTrigger className="group block w-full cursor-pointer rounded-b-2xl px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset">
        <span className="flex items-center justify-between gap-4 border-t border-subtle pt-[17px] pb-4">
          <span className="min-w-0">
            <span className="block font-semibold text-tertiary">{title}</span>
            <span className="block text-sm text-tertiary">{optimisticSummary}</span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 text-icon-tertiary transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Event Reminder</DialogTitle>
        <DialogDescription className="mt-1.5">
          Choose how you’d like to be reminded before the event starts.
        </DialogDescription>

        <form
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            saveReminderChannel(new FormData(submitEvent.currentTarget));
          }}
        >
          <fieldset className="mt-4 grid gap-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_CHANNELS.map((channel) => (
              <label
                key={channel}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-subtle bg-white px-3 has-checked:border-primary has-focus-visible:ring-2 has-focus-visible:ring-primary"
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={channel}
                  defaultChecked={channel === reminderChannel}
                  className="size-4 accent-primary outline-none"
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

          <div className="mt-5 grid grid-cols-2 gap-2">
            <DialogClose render={<Button variant="secondary" size="lg" />}>Cancel</DialogClose>
            <Button type="submit" size="lg" disabled={isPending}>
              Save Reminder
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
