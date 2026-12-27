'use client';

import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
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
  triggerClassName?: string;
  title: string;
  description: string;
  fieldLabel: string;
  fieldType: 'email' | 'textarea';
  submitLabel: string;
  successMessage: string;
  submitAction: (submissionText: string) => Promise<ActionResult>;
}

// A dialog with one text field whose value is validated and saved by a Server Action.
export function TextSubmissionDialog({
  triggerContent,
  triggerClassName,
  ...formProps
}: TextSubmissionDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className={triggerClassName}>{triggerContent}</DialogTrigger>
      <DialogContent>
        {/* The popup unmounts on close, so every opening starts with a fresh form. */}
        <TextSubmissionForm {...formProps} />
      </DialogContent>
    </Dialog>
  );
}

function TextSubmissionForm({
  title,
  description,
  fieldLabel,
  fieldType,
  submitLabel,
  successMessage,
  submitAction,
}: Omit<TextSubmissionDialogProps, 'triggerContent' | 'triggerClassName'>) {
  const [submissionResult, setSubmissionResult] = useState<ActionResult | null>(null);
  const [isSubmitting, startSubmission] = useTransition();

  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const submissionText = String(new FormData(submitEvent.currentTarget).get('submissionText'));
    startSubmission(async () => {
      setSubmissionResult(await submitAction(submissionText));
    });
  }

  const submissionError = submissionResult?.ok === false ? submissionResult.error : null;
  const fieldClassName =
    'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-900/40 focus-visible:outline-none';
  const fieldProps = {
    name: 'submissionText',
    className: fieldClassName,
    'aria-invalid': submissionError !== null,
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-neutral-800">
        {fieldLabel}
        {fieldType === 'textarea' ? (
          <textarea rows={4} {...fieldProps} />
        ) : (
          <input type="email" autoComplete="off" {...fieldProps} />
        )}
      </label>

      {submissionError && (
        <p role="alert" className="text-sm text-red-700">
          {submissionError}
        </p>
      )}
      {submissionResult?.ok && (
        <p role="status" className="text-sm text-green-800">
          {successMessage}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <DialogClose render={<Button variant="secondary" className="max-md:h-11" />}>
          Close
        </DialogClose>
        <Button type="submit" disabled={isSubmitting} className="max-md:h-11">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
