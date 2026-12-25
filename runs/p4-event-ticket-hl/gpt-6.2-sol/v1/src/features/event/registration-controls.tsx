'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cancelRegistration, restoreRegistration } from '@/features/event/actions';

export function CancelRegistrationDialog({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function confirmCancellation() {
    setError(undefined);
    startTransition(async () => {
      const result = await cancelRegistration(slug);
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      setError(undefined);
    }}>
      <DialogTrigger className="inline-flex min-h-11 cursor-pointer items-center underline decoration-[#929ba2] underline-offset-4 md:inline md:min-h-0">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel Registration</DialogTitle>
        <DialogDescription className="mt-2">Cancel your registration for this event?</DialogDescription>
        {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="secondary" size="lg" />} disabled={pending}>Keep Registration</DialogClose>
          <Button variant="destructive" size="lg" disabled={pending} onClick={confirmCancellation}>
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreRegistrationButton({ slug }: { slug: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function registerAgain() {
    setError(undefined);
    startTransition(async () => {
      const result = await restoreRegistration(slug);
      setError(result.error);
    });
  }

  return (
    <>
      <Button size="lg" className="mt-4" disabled={pending} onClick={registerAgain}>Register Again</Button>
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
    </>
  );
}
