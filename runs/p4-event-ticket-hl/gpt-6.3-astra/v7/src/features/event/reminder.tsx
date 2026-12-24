'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { setReminder } from './actions';

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [channel, showChannel] = useOptimistic(readiness.reminderChannel);
  const [error, setError] = useState<string>();

  function selectChannel(next: ReminderChannel) {
    startTransition(async () => {
      showChannel(next);
      const result = await setReminder(next);
      setError(result.error);
      if (!result.error) {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="mt-4 -mx-0.5 flex w-[calc(100%+4px)] items-center justify-between border-t border-black/6 pt-4 text-left text-[#696d72]">
        <span>
          <span className="block font-bold">{readiness.title}</span>
          <span className="mt-1 block text-sm">{readiness.summary.replace(readiness.reminderChannel, channel)}</span>
        </span>
        <ChevronRight size={16} />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Reminder channel</DialogTitle>
        <div className="mt-4 grid gap-2">
          {channels.map((option) => (
            <button
              key={option}
              disabled={pending}
              aria-pressed={channel === option}
              onClick={() => selectChannel(option)}
              className="min-h-11 rounded-lg bg-neutral-100 aria-pressed:bg-neutral-900 aria-pressed:text-white"
            >
              {option}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
