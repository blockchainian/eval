'use client';

import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

type EventFormDialogProps = {
  title: string;
  trigger: ReactNode;
  triggerClassName: string;
  submitLabel: string;
  successMessage?: string;
  children: ReactNode;
  submit: (form: FormData) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function EventFormDialog({
  title, trigger, triggerClassName, submitLabel, successMessage, children, submit,
}: EventFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [pending, startTransition] = useTransition();

  function changeOpen(nextOpen: boolean) {
    if (pending) {
      return;
    }

    if (nextOpen) {
      setError('');
      setSubmitted(false);
    }

    setOpen(nextOpen);
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const form = new FormData(event.currentTarget);
    setError('');
    startTransition(async () => {
      const result = await submit(form);
      if (!result.ok) {
        setError(result.error);
      } else if (successMessage) {
        setSubmitted(true);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger className={triggerClassName}>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        {submitted ? (
          <div className="mt-4 grid gap-4">
            <p role="status">{successMessage}</p>
            <DialogClose render={<Button size="lg" />} className="justify-self-end">Done</DialogClose>
          </div>
        ) : (
          <form className="mt-4 grid gap-4" onSubmit={submitForm} noValidate aria-busy={pending}>
            {children}
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <DialogClose render={<Button size="lg" variant="outline" />} disabled={pending}>Close</DialogClose>
              <Button type="submit" size="lg" disabled={pending}>{submitLabel}</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
