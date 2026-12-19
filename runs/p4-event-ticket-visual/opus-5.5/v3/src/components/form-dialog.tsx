'use client';

import { useId, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { ActionFeedback } from '@/components/action-feedback';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { IDLE_RESULT, type ActionResult } from '@/lib/actions/action-result';

export interface FormDialogField {
  name: string;
  label: string;
  kind: 'email' | 'textarea';
  placeholder: string;
}

interface FormDialogProps {
  trigger: ReactNode;
  triggerClassName: string;
  title: string;
  description: string;
  field: FormDialogField;
  submitLabel: string;
  action: (formData: FormData) => Promise<ActionResult>;
  children?: ReactNode;
}

const inputClassName =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-ink outline-none placeholder:text-neutral-500 focus-visible:border-neutral-500 focus-visible:ring-2 focus-visible:ring-neutral-900/15 aria-[invalid=true]:border-red-600 md:text-sm';

/** A dialog holding a single-field form that submits to a Server Action and reports its result inline. */
export function FormDialog({
  trigger,
  triggerClassName,
  title,
  description,
  field,
  submitLabel,
  action,
  children,
}: FormDialogProps) {
  const fieldId = useId();
  const feedbackId = `${fieldId}-feedback`;
  const [result, setResult] = useState<ActionResult>(IDLE_RESULT);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const next = await action(formData);
      setResult(next);
      if (next.status === 'success') {
        form.reset();
      }
    });
  }

  const isInvalid = result.status === 'error';
  const sharedFieldProps = {
    id: fieldId,
    name: field.name,
    placeholder: field.placeholder,
    'aria-invalid': isInvalid,
    'aria-describedby': result.status === 'idle' ? undefined : feedbackId,
    className: inputClassName,
  };

  return (
    <Dialog onOpenChange={(open) => !open && setResult(IDLE_RESULT)}>
      <DialogTrigger className={triggerClassName}>
        {trigger}
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <DialogTitle className="text-lg">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={fieldId} className="text-sm font-medium text-ink">
              {field.label}
            </label>
            {field.kind === 'textarea' ? (
              <textarea rows={4} {...sharedFieldProps} className={`${inputClassName} resize-none`} />
            ) : (
              <input type="email" autoComplete="email" {...sharedFieldProps} />
            )}
            <ActionFeedback id={feedbackId} result={result} />
          </div>
          {children}
          <div className="flex justify-end gap-2">
            <DialogClose render={<Button variant="secondary" className="tap-target" />}>Close</DialogClose>
            <Button type="submit" disabled={isPending} className="tap-target">
              {isPending ? 'Sending…' : submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
