'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cancelRegistration, restoreRegistration, setReminder } from './actions';

function useRegistrationAction() {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(action: () => Promise<{ error?: string }>, onSuccess?: () => void) {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) {
          setError(result.error);
          return;
        }
        onSuccess?.();
      } catch {
        setError('Unable to update registration. Please try again.');
      }
    });
  }

  return { pending, submit, alert: error && <p role="alert" className="text-red-700">{error}</p> };
}

export function RegisterAgain() {
  const { pending, submit, alert } = useRegistrationAction();

  return (
    <>
      <Button size="lg" disabled={pending} onClick={() => submit(restoreRegistration)}>Register Again</Button>
      {alert}
    </>
  );
}

export function CancelRegistration() {
  const { pending, submit, alert } = useRegistrationAction();

  return (
    <Dialog>
      <DialogTrigger className="min-h-11 underline decoration-black/10 underline-offset-4 md:min-h-0">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel your registration?</DialogTitle>
        {alert}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Keep it</DialogClose>
          <Button size="lg" variant="destructive" disabled={pending} onClick={() => submit(cancelRegistration)}>
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [open, setOpen] = useState(false);
  const [channel, showChannel] = useOptimistic(readiness.reminderChannel);
  const { pending, submit, alert } = useRegistrationAction();

  function updatePreference(form: FormData) {
    const selected = form.get('channel') as ReminderChannel;
    submit(() => {
      showChannel(selected);
      return setReminder(selected);
    }, () => setOpen(false));
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="mt-4 flex w-full items-center justify-between border-t border-black/5 pt-[18px] pb-4 text-left text-[#686d72]">
        <span>
          <strong className="block font-[660]">{readiness.title}</strong>
          <span className="mt-0.5 block text-sm leading-[21px]">{readiness.summary.replace(readiness.reminderChannel, channel)}</span>
        </span>
        <ChevronRight size={16} />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>{readiness.title}</DialogTitle>
        <form action={updatePreference} className="mt-4 grid gap-3">
          <fieldset className="grid gap-2">
            <legend>Reminder channel</legend>
            {(['Email', 'SMS', 'None'] as const).map(option => (
              <label key={option} className="flex h-11 items-center gap-3">
                <input className="size-5 cursor-pointer max-md:before:absolute max-md:before:-inset-3 max-md:relative" type="radio" name="channel" value={option} defaultChecked={option === channel} />
                {option}
              </label>
            ))}
          </fieldset>
          {alert}
          <Button size="lg" type="submit" disabled={pending}>Save Reminder</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
