'use client';

import { useId, useState, useTransition } from 'react';
import type { SubmitEvent, ReactElement, ReactNode } from 'react';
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

export interface FormDialogControlProps {
  id: string;
  className: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FormDialogFormProps {
  title: string;
  description: string;
  fieldLabel: string;
  submitLabel: string;
  successMessage: string;
  renderControl: (controlProps: FormDialogControlProps) => ReactNode;
  submitForm: (formData: FormData) => Promise<ActionResult>;
}

interface FormDialogProps extends FormDialogFormProps {
  trigger: ReactElement;
}

/** A single-field form in a dialog that shows server errors inline and confirms success. */
export function FormDialog({ trigger, ...formProps }: FormDialogProps) {
  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <FormDialogForm {...formProps} />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted only while the dialog is open, so every opening starts from a clean form. */
function FormDialogForm({
  title,
  description,
  fieldLabel,
  submitLabel,
  successMessage,
  renderControl,
  submitForm,
}: FormDialogFormProps) {
  const controlId = useId();
  const errorId = useId();
  const [submitResult, setSubmitResult] = useState<ActionResult | null>(null);
  const [isSubmitting, startSubmitting] = useTransition();
  const errorMessage = submitResult?.status === 'error' ? submitResult.message : null;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startSubmitting(async () => {
      try {
        setSubmitResult(await submitForm(formData));
      } catch {
        setSubmitResult({
          status: 'error',
          message: 'Unable to reach the server. Please try again.',
        });
      }
    });
  }

  if (submitResult?.status === 'success') {
    return (
      <>
        <DialogTitle>{title}</DialogTitle>
        <p role="status" className="mt-2 text-sm text-secondary">
          {successMessage}
        </p>
        <DialogClose render={<Button size="lg" className="mt-5 w-full" autoFocus />}>
          Done
        </DialogClose>
      </>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription className="mt-1">{description}</DialogDescription>

      <label htmlFor={controlId} className="mt-4 block text-sm font-medium">
        {fieldLabel}
      </label>
      {renderControl({
        id: controlId,
        className:
          'mt-1.5 block w-full rounded-lg border border-control-border bg-white px-3 py-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary/70 aria-invalid:border-danger',
        'aria-invalid': errorMessage !== null,
        'aria-describedby': errorMessage ? errorId : undefined,
      })}
      {errorMessage ? (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-danger">
          {errorMessage}
        </p>
      ) : null}

      <div className="mt-5 grid grid-cols-2 gap-2">
        <DialogClose render={<Button variant="secondary" size="lg" />}>Close</DialogClose>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
