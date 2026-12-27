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
import type { ActionResult } from '@/types/action-result';

interface FormDialogProps {
  triggerContent: ReactNode;
  triggerClassName: string;
  title: string;
  description: string;
  fieldLabel: string;
  fieldType: 'email' | 'textarea';
  submitLabel: string;
  successMessage: string;
  submitAction: (fieldText: string) => Promise<ActionResult>;
}

const fieldClassName =
  'w-full rounded-lg border border-neutral-500 bg-white px-3 py-2 text-base text-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40';

// A dialog with a single text field that is submitted to a Server Action.
export function FormDialog({ triggerContent, triggerClassName, ...formProps }: FormDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger className={triggerClassName}>{triggerContent}</DialogTrigger>
      <DialogContent>
        <DialogForm {...formProps} />
      </DialogContent>
    </Dialog>
  );
}

// Mounted only while the dialog is open, so every opening starts with a clean form.
function DialogForm({
  title,
  description,
  fieldLabel,
  fieldType,
  submitLabel,
  successMessage,
  submitAction,
}: Omit<FormDialogProps, 'triggerContent' | 'triggerClassName'>) {
  const [fieldText, setFieldText] = useState('');
  const [submitResult, setSubmitResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const errorMessage = submitResult && !submitResult.ok ? submitResult.error : null;

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitResult(null);
    startTransition(async () => {
      const actionResult = await submitAction(fieldText);
      setSubmitResult(actionResult);
    });
  }

  const fieldProps = {
    id: 'dialog-field',
    value: fieldText,
    'aria-invalid': errorMessage !== null,
    'aria-describedby': errorMessage ? 'dialog-field-error' : undefined,
    onChange: (event: { target: { value: string } }) => setFieldText(event.target.value),
  };

  return (
    <form noValidate onSubmit={submitForm} className="flex flex-col gap-3">
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>

      {submitResult?.ok ? (
        <p role="status" className="text-sm font-medium text-neutral-900">
          {successMessage}
        </p>
      ) : (
        <label htmlFor="dialog-field" className="flex flex-col gap-1.5 text-sm font-medium">
          {fieldLabel}
          {fieldType === 'textarea' ? (
            <textarea {...fieldProps} rows={4} className={fieldClassName} />
          ) : (
            <input {...fieldProps} type="email" className={`${fieldClassName} h-11`} />
          )}
        </label>
      )}

      {errorMessage && (
        <p id="dialog-field-error" role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-2">
        <DialogClose render={<Button variant="secondary" className="max-md:h-11" />}>
          {submitResult?.ok ? 'Done' : 'Cancel'}
        </DialogClose>
        {!submitResult?.ok && (
          <Button type="submit" disabled={isPending} className="max-md:h-11">
            {submitLabel}
          </Button>
        )}
      </div>
    </form>
  );
}
