'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface FeedbackDialogProps {
  title: string;
  fieldLabel: string;
  submitLabel: string;
  confirmation: string;
  submitAction: (text: string) => Promise<string | null>;
}

export function FeedbackDialog({
  title, fieldLabel, submitLabel, confirmation, submitAction,
}: FeedbackDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function submit(form: FormData) {
    setError(null);
    startTransition(async () => {
      const failure = await submitAction(String(form.get('feedback') ?? ''));
      if (failure) {
        setError(failure);
        return;
      }

      setOpen(false);
      setSent(true);
    });
  }

  function changeOpen(nextOpen: boolean) {
    if (!pending) {
      setOpen(nextOpen);
      setError(null);
      setSent(false);
    }
  }

  return (
    <div>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger className="min-h-11 cursor-pointer font-medium transition-colors hover:text-black active:text-neutral-700 md:min-h-7">
          {title}
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>{title}</DialogTitle>

          <form action={submit} className="mt-4 grid gap-4 text-sm">
            <label className="grid gap-2 font-medium">
              {fieldLabel}
              <textarea
                name="feedback"
                rows={4}
                className="w-full resize-y rounded-lg border border-neutral-400 p-3 font-normal"
              />
            </label>
            {error && <p role="alert" className="text-red-700">{error}</p>}

            <div className="flex justify-end gap-2">
              <DialogClose disabled={pending} className="min-h-11 rounded-lg px-3 hover:bg-neutral-100">
                Cancel
              </DialogClose>
              <Button type="submit" size="lg" disabled={pending}>{submitLabel}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {sent && <p role="status">{confirmation}</p>}
    </div>
  );
}
