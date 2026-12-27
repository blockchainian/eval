'use client';

import { useId, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionResult } from '@/types/action';

interface TextSubmissionDialogProps {
  triggerContent: ReactNode;
  triggerClassName: string;
  title: string;
  description: string;
  fieldLabel: string;
  fieldType: 'email' | 'textarea';
  submitLabel: string;
  successMessage: string;
  submitText: (text: string) => Promise<ActionResult>;
}

const fieldClassName =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40';

export function TextSubmissionDialog({
  triggerContent,
  triggerClassName,
  title,
  description,
  fieldLabel,
  fieldType,
  submitLabel,
  successMessage,
  submitText,
}: TextSubmissionDialogProps) {
  const fieldId = useId();
  const errorId = useId();
  const [submissionResult, setSubmissionResult] = useState<ActionResult | null>(null);
  const [isSubmitting, startSubmission] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedText = String(new FormData(event.currentTarget).get('text') ?? '');

    startSubmission(async () => {
      const result = await submitText(submittedText);
      setSubmissionResult(result);
    });
  }

  const errorMessage = submissionResult?.ok === false ? submissionResult.error : null;
  const fieldProps = {
    id: fieldId,
    name: 'text',
    className: fieldClassName,
    'aria-invalid': errorMessage !== null,
    'aria-describedby': errorMessage ? errorId : undefined,
  };

  return (
    <Dialog onOpenChange={() => setSubmissionResult(null)}>
      <DialogTrigger className={triggerClassName}>{triggerContent}</DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">{description}</DialogDescription>

        {submissionResult?.ok ? (
          <div className="mt-4 flex flex-col gap-4">
            <p role="status" className="text-sm text-neutral-800">
              {successMessage}
            </p>
            <DialogClose render={<Button variant="secondary" size="lg" />}>Done</DialogClose>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
            <label htmlFor={fieldId} className="text-sm font-medium text-neutral-800">
              {fieldLabel}
            </label>
            {fieldType === 'textarea' ? (
              <textarea {...fieldProps} rows={4} />
            ) : (
              <input {...fieldProps} type="email" autoComplete="email" />
            )}

            {errorMessage && (
              <p id={errorId} role="alert" className="text-sm text-red-700">
                {errorMessage}
              </p>
            )}

            <div className="mt-1 flex justify-end gap-2">
              <DialogClose render={<Button variant="secondary" size="lg" />}>Close</DialogClose>
              <Button type="submit" size="lg" disabled={isSubmitting}>
                {submitLabel}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
