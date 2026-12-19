'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderChannel } from '@/features/registration/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

type ReminderDialogProps = Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic({ summary, reminderChannel });

  function save(formData: FormData) {
    const next = formData.get('reminderChannel');

    setError(null);
    setOpen(false);
    startTransition(async () => {
      if (typeof next === 'string' && next !== reminderChannel) {
        setOptimistic({
          reminderChannel: next as ReminderChannel,
          summary: summary.replace(`Reminder: ${reminderChannel}`, `Reminder: ${next}`),
        });
      }

      const result = await updateReminderChannel(next);

      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors outline-none hover:bg-control/60 focus-visible:bg-control/60 active:bg-control max-md:min-h-14">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-fg">{title}</span>
          <span className="block truncate text-sm text-fg-secondary">{optimistic.summary}</span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-fg-secondary transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </DialogTrigger>
      <p role="alert" className="px-4 pb-3 text-sm text-accent-event empty:hidden">
        {error}
      </p>
      <DialogContent>
        <DialogTitle>Event Reminders</DialogTitle>
        <DialogDescription className="mt-1 text-fg-secondary">
          Choose how you would like to be reminded before the event starts.
        </DialogDescription>
        <form action={save} className="mt-4 flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_CHANNELS.map((channel) => (
              <label
                key={channel}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm font-medium text-fg transition-colors hover:bg-control/50',
                  'has-[:checked]:border-fg/30 has-[:checked]:bg-control/60',
                )}
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={channel}
                  defaultChecked={channel === optimistic.reminderChannel}
                  className="size-4 accent-fg"
                />
                {channel}
              </label>
            ))}
          </fieldset>
          <div className="flex justify-end gap-2">
            <DialogClose className={buttonVariants({ variant: 'ghost', className: 'max-md:h-11' })}>
              Close
            </DialogClose>
            <Button type="submit" className="max-md:h-11">
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
