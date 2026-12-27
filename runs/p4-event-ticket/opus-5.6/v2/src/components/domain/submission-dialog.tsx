'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { SubmissionAction } from '@/types/action';

export interface SubmissionFieldProps {
  id: string;
  className: string;
  defaultValue: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface SubmissionFormProps {
  fieldLabel: string;
  submitLabel: string;
  submitAction: SubmissionAction;
  renderField: (fieldProps: SubmissionFieldProps) => ReactNode;
}

interface SubmissionDialogProps extends SubmissionFormProps {
  triggerClassName: string;
  triggerContent: ReactNode;
  title: string;
  description: string;
}

/** A dialog that submits one text field to a Server Action and reports the outcome. */
export function SubmissionDialog({
  triggerClassName,
  triggerContent,
  title,
  description,
  ...formProps
}: SubmissionDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className={triggerClassName}>{triggerContent}</DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">{description}</DialogDescription>

        {/* The popup unmounts on close, so each opening starts with a fresh form. */}
        <SubmissionForm {...formProps} />
      </DialogContent>
    </Dialog>
  );
}

function SubmissionForm({
  fieldLabel,
  submitLabel,
  submitAction,
  renderField,
}: SubmissionFormProps) {
  const [submissionState, formAction, isPending] = useActionState(submitAction, {
    status: 'idle',
  });
  const fieldId = useId();
  const errorId = useId();
  const hasError = submissionState.status === 'error';

  if (submissionState.status === 'success') {
    return (
      <div className="mt-4">
        <p role="status" className="text-sm break-words text-primary">
          {submissionState.message}
        </p>

        <DialogClose render={<Button className="mt-4 w-full" />}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="mt-4">
      <label htmlFor={fieldId} className="text-sm font-medium text-primary">
        {fieldLabel}
      </label>

      {renderField({
        id: fieldId,
        className:
          'mt-1.5 block w-full rounded-lg border border-neutral-500 bg-elevated px-3 py-2.5 text-base text-primary outline-none placeholder:text-neutral-500 focus-visible:ring-2 focus-visible:ring-neutral-900/60 aria-invalid:border-red-700',
        defaultValue: hasError ? submissionState.submittedText : '',
        'aria-invalid': hasError,
        'aria-describedby': hasError ? errorId : undefined,
      })}

      {hasError && (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-700">
          {submissionState.message}
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <DialogClose render={<Button variant="secondary" />}>Close</DialogClose>
        <Button type="submit" disabled={isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
