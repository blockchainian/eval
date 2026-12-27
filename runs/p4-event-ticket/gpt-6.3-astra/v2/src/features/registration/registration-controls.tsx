'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  cancelRegistration,
  restoreRegistration,
  updateReminder,
} from '@/lib/api/event-actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({ readiness }: { readiness: RegistrationReadiness }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, startReminderUpdate] = useTransition();
  const [selectedChannel, selectChannel] = useOptimistic(readiness.reminderChannel);
  const [reminderError, setReminderError] = useState<string>();

  function changeReminder(channel: ReminderChannel) {
    startReminderUpdate(async () => {
      selectChannel(channel);
      const { error } = await updateReminder(channel);
      setReminderError(error);
      if (!error) {
        setIsOpen(false);
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger className="-mx-0.5 flex w-[calc(100%+4px)] items-center justify-between gap-2 border-t border-black/[0.055] py-4 text-left text-[#9da2a4] hover:text-neutral-700">
        <span>
          <span className="block font-bold tracking-[-0.015em]">{readiness.title}</span>
          <span className="mt-0.5 block text-sm leading-[21px]">{readiness.summary}</span>
        </span>
        <ChevronRight size={16} aria-hidden />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>{readiness.title}</DialogTitle>
        <DialogDescription className="mt-2">Choose a reminder channel.</DialogDescription>
        <div className="my-4 grid gap-2">
          {reminderChannels.map((channel) => (
            <Button
              key={channel}
              variant="outline"
              size="lg"
              className="justify-between"
              aria-pressed={selectedChannel === channel}
              disabled={isSaving}
              onClick={() => changeReminder(channel)}
            >
              {channel}
              {selectedChannel === channel && <Check size={16} aria-hidden />}
            </Button>
          ))}
        </div>
        {reminderError && <p role="alert">{reminderError}</p>}
        <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
          Close
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

export function CancelRegistrationDialog({ registrationId }: { registrationId: string }) {
  const [isCancelling, startCancellation] = useTransition();
  const [cancellationError, setCancellationError] = useState<string>();

  function confirmCancellation() {
    startCancellation(async () => {
      const { error } = await cancelRegistration(registrationId);
      setCancellationError(error);
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="min-h-11 text-[#586371] underline decoration-black/15 underline-offset-4 hover:decoration-current md:min-h-0">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="mt-2">
          Your ticket will no longer be valid.
        </DialogDescription>
        {cancellationError && <p role="alert">{cancellationError}</p>}
        <div className="mt-4 grid gap-2">
          <Button
            variant="destructive"
            size="lg"
            disabled={isCancelling}
            onClick={confirmCancellation}
          >
            Cancel Registration
          </Button>
          <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            Keep Registration
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreRegistrationButton({ registrationId }: { registrationId: string }) {
  const [isRestoring, startRestoration] = useTransition();
  const [registrationError, setRegistrationError] = useState<string>();

  function registerAgain() {
    startRestoration(async () => {
      const { error } = await restoreRegistration(registrationId);
      setRegistrationError(error);
    });
  }

  return (
    <>
      <Button size="lg" disabled={isRestoring} onClick={registerAgain}>
        Register Again
      </Button>
      {registrationError && <p role="alert">{registrationError}</p>}
    </>
  );
}
