'use client';

import { useId, useState, useTransition, type SubmitEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionResult } from '@/features/event/actions';
import { cn } from '@/utils/cn';

interface TextEntryDialogProps {
  trigger: ReactNode;
  triggerClassName: string;
  title: string;
  description: string;
  fieldLabel: string;
  fieldType: 'email' | 'textarea';
  placeholder: string;
  submitLabel: string;
  successMessage: string;
  action: (value: string) => Promise<ActionResult>;
}

const fieldClassName =
  'w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/80 outline-none transition-colors focus-visible:border-ink/30 focus-visible:ring-2 focus-visible:ring-ink/10 aria-invalid:border-accent-event/60 max-md:min-h-11';

export function TextEntryDialog({
  trigger,
  triggerClassName,
  title,
  description,
  fieldLabel,
  fieldType,
  placeholder,
  submitLabel,
  successMessage,
  action,
}: TextEntryDialogProps) {
  const fieldId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setValue('');
      setError(null);
      setSucceeded(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await action(value);
      if (result.ok) {
        setSucceeded(true);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className={triggerClassName}>{trigger}</DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>{title}</DialogTitle>
        {succeeded ? (
          <div className="mt-2 flex flex-col gap-4">
            <p role="status" className="text-sm text-ink-secondary">
              {successMessage}
            </p>
            <DialogClose className="self-end" render={<Button variant="secondary" />}>
              Done
            </DialogClose>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-1 flex flex-col gap-4" noValidate>
            <DialogDescription>{description}</DialogDescription>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={fieldId} className="text-xs font-medium text-ink-secondary">
                {fieldLabel}
              </label>
              {fieldType === 'textarea' ? (
                <textarea
                  id={fieldId}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  placeholder={placeholder}
                  rows={4}
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                  className={cn(fieldClassName, 'resize-none')}
                />
              ) : (
                <input
                  id={fieldId}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  placeholder={placeholder}
                  required
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                  className={cn(fieldClassName, 'h-10')}
                />
              )}
              {error ? (
                <p id={errorId} role="alert" className="text-xs text-accent-event">
                  {error}
                </p>
              ) : null}
            </div>
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button variant="ghost" className="max-md:h-11" />}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={isPending} className="max-md:h-11">
                {isPending ? 'Sending…' : submitLabel}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
