'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { updateReminder } from '@/features/registration/actions';
import type { ReminderChannel } from '@/types/event';

interface ReminderDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isPending, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);

  function chooseChannel(chosenChannel: ReminderChannel) {
    setIsOpen(false);
    setErrorMessage('');

    startTransition(async () => {
      setOptimisticChannel(chosenChannel);
      const actionState = await updateReminder(chosenChannel);
      if (actionState.status === 'error') {
        setErrorMessage(actionState.message);
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        aria-busy={isPending}
        className="flex w-full items-center justify-between gap-3 rounded-lg pt-4 pr-1 pb-[17px] text-left outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
      >
        <span className="min-w-0">
          <span className="block text-base leading-6 font-semibold text-muted">{title}</span>
          <span className="mt-0.5 block text-sm leading-5 text-muted">
            {summary.replace(reminderChannel, optimisticChannel)}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
      </DialogTrigger>
      <p role="alert" className="text-sm text-red-700">
        {errorMessage}
      </p>

      <DialogContent>
        <DialogTitle>Event reminder</DialogTitle>
        <DialogDescription className="mt-1">How should we remind you before the event?</DialogDescription>
        <div className="mt-4 flex flex-col gap-2">
          {reminderChannels.map((channel) => (
            <Button
              key={channel}
              variant={channel === optimisticChannel ? 'default' : 'secondary'}
              aria-pressed={channel === optimisticChannel}
              onClick={() => chooseChannel(channel)}
              className="h-11"
            >
              {channel}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
