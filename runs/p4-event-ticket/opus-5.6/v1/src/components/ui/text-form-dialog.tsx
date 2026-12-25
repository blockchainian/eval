'use client';

import { useId, useState, useTransition, type ReactNode, type SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionResult } from '@/types/action-result';
import { cn } from '@/utils/cn';

const CONNECTION_ERROR_MESSAGE =
  'Something went wrong. Check your connection and try again.';

const FIELD_CLASS_NAME =
  'w-full rounded-lg border border-neutral-500 bg-white px-3 text-sm text-neutral-950 outline-none transition-colors focus-visible:border-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900 aria-invalid:border-red-700 motion-reduce:transition-none max-md:text-base';

const DIALOG_BUTTON_CLASS_NAME =
  'focus-visible:ring-neutral-900 focus-visible:ring-offset-2 motion-reduce:transition-none max-md:h-11 max-md:min-w-11';

interface TextFormProps {
  fieldLabel: string;
  fieldType: 'email' | 'textarea';
  submitLabel: string;
  submitText: (text: string) => Promise<ActionResult>;
  children?: ReactNode;
}

interface TextFormDialogProps extends TextFormProps {
  title: string;
  description: string;
  triggerClassName?: string;
  triggerContent: ReactNode;
}

export function TextFormDialog({
  title,
  description,
  triggerClassName,
  triggerContent,
  ...formProps
}: TextFormDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className={triggerClassName}>{triggerContent}</DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">{description}</DialogDescription>

        <TextForm {...formProps} />
      </DialogContent>
    </Dialog>
  );
}

/** Lives inside the dialog content so closing the dialog discards the draft and result. */
function TextForm({
  fieldLabel,
  fieldType,
  submitLabel,
  submitText,
  children,
}: TextFormProps) {
  const [draftText, setDraftText] = useState('');
  const [submissionResult, setSubmissionResult] = useState<ActionResult | null>(null);
  const [isSubmitting, startSubmission] = useTransition();
  const fieldId = useId();
  const errorId = useId();

  const hasError = submissionResult?.status === 'error';

  const sharedFieldProps = {
    id: fieldId,
    value: draftText,
    readOnly: isSubmitting,
    'aria-invalid': hasError,
    'aria-describedby': hasError ? errorId : undefined,
  };

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setSubmissionResult(null);

    startSubmission(async () => {
      try {
        const result = await submitText(draftText);
        setSubmissionResult(result);

        if (result.status === 'success') {
          setDraftText('');
        }
      } catch {
        setSubmissionResult({ status: 'error', message: CONNECTION_ERROR_MESSAGE });
      }
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-4">
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-neutral-800">
        {fieldLabel}
      </label>

      {fieldType === 'email' ? (
        <input
          {...sharedFieldProps}
          type="email"
          autoComplete="off"
          onChange={(event) => setDraftText(event.target.value)}
          className={cn(FIELD_CLASS_NAME, 'h-10 max-md:h-11')}
        />
      ) : (
        <textarea
          {...sharedFieldProps}
          rows={4}
          onChange={(event) => setDraftText(event.target.value)}
          className={cn(FIELD_CLASS_NAME, 'block min-h-24 resize-y py-2')}
        />
      )}

      {hasError && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-red-700">
          {submissionResult.message}
        </p>
      )}

      {submissionResult?.status === 'success' && (
        <p role="status" className="mt-2 text-sm break-words text-green-800">
          {submissionResult.message}
        </p>
      )}

      {children}

      <div className="mt-5 flex justify-end gap-2">
        <DialogClose
          render={<Button variant="secondary" className={DIALOG_BUTTON_CLASS_NAME} />}
        >
          Close
        </DialogClose>

        {/* Stays focusable while disabled so keyboard focus is not lost during submission. */}
        <Button
          type="submit"
          disabled={isSubmitting}
          focusableWhenDisabled
          className={cn(DIALOG_BUTTON_CLASS_NAME, 'data-disabled:opacity-50')}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
