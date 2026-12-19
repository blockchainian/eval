'use client';

import { Check, ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import type { EventRegistration, RegistrationReadiness, ReminderChannel } from '@/types/event';
import { setRegistration, setReminder } from './actions';

export function RegistrationControl({ status }: Pick<EventRegistration, 'status'>) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(false);

  function changeRegistration() {
    setError(undefined);
    startTransition(async () => {
      const result = await setRegistration(status === 'going' ? 'cancelled' : 'going');
      setError(result.error);
      if (!result.error) {
        setOpen(false);
      }
    });
  }

  if (status === 'cancelled') {
    return (
      <>
        <Button className="max-md:h-11" disabled={pending} onClick={changeRegistration}>
          Register Again
        </Button>
        {error && <p role="alert">{error}</p>}
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <p className="text-[13px] leading-5 text-(--text-secondary)">
        No longer able to attend? Notify the host by{' '}
        <DialogTrigger className="font-medium underline underline-offset-2 hover:text-black max-md:min-h-11">
          canceling your registration
        </DialogTrigger>.
      </p>
      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="my-4">
          Your ticket will be canceled and the host will be notified.
        </DialogDescription>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <DialogClose className={buttonVariants({ variant: 'secondary', className: 'max-md:h-11' })}>
            Keep ticket
          </DialogClose>
          <Button variant="destructive" className="max-md:h-11" onClick={changeRegistration} disabled={pending}>
            Cancel registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({
  title, summary, reminderChannel,
}: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>) {
  const [channel, selectChannel] = useOptimistic(reminderChannel);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function changeChannel(next: ReminderChannel) {
    setError(undefined);
    startTransition(async () => {
      selectChannel(next);
      const result = await setReminder(next);
      setError(result.error);
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="flex w-full items-center justify-between gap-2 rounded-b-[20px] border-t border-(--border-subtle) px-5 py-4 text-left transition-colors hover:bg-black/5 active:bg-black/10 md:px-6">
        <span>
          <span className="block text-sm font-semibold">{title}</span>
          <span className="mt-0.5 block text-[13px] text-(--text-secondary)">
            {summary.replace(reminderChannel, channel)}
          </span>
        </span>
        <ChevronRight size={18} aria-hidden className="shrink-0 text-(--text-secondary)" />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Event reminder</DialogTitle>
        <div className="my-4 grid gap-2">
          {channels.map((option) => (
            <Button
              key={option}
              variant="secondary"
              className="h-11 justify-between"
              aria-pressed={option === channel}
              disabled={pending}
              onClick={() => changeChannel(option)}
            >
              {option}
              {option === channel && <Check size={16} aria-hidden />}
            </Button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <DialogClose className={buttonVariants({ className: 'w-full max-md:h-11' })}>Done</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
