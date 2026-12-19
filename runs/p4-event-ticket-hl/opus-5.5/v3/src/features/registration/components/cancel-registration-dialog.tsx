'use client';

import { useState, useTransition } from 'react';
import { ActionFeedback } from '@/components/action-feedback';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cancelRegistration } from '@/features/registration/registration-actions';
import { IDLE_RESULT, type ActionResult } from '@/lib/actions/action-result';

export function CancelRegistrationDialog({ eventTitle }: { eventTitle: string }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<ActionResult>(IDLE_RESULT);
  const [isPending, startTransition] = useTransition();

  function confirmCancel() {
    startTransition(async () => {
      const response = await cancelRegistration();
      setResult(response);
      if (response.status === 'success') {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setResult(IDLE_RESULT);
      }}
    >
      <DialogTrigger className="tap-target inline-flex items-center rounded text-ink-secondary underline decoration-neutral-300 underline-offset-4 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:inline">
        canceling your registration
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle className="text-lg">Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          We will let the host know you can no longer attend {eventTitle}.
        </DialogDescription>
        <ActionFeedback result={result} className="mt-3" />
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="secondary" className="tap-target" />}>Keep Registration</DialogClose>
          <Button variant="destructive" className="tap-target" disabled={isPending} onClick={confirmCancel}>
            {isPending ? 'Cancelling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
