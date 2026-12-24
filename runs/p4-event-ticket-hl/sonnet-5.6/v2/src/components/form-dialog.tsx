'use client';

import { useActionState, useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionState } from '@/types/action';

interface FormDialogProps {
  triggerContent: ReactNode;
  triggerClassName: string;
  title: string;
  description: string;
  fieldName: string;
  fieldLabel: string;
  fieldType: 'email' | 'textarea';
  submitLabel: string;
  submitForm: (previousState: ActionState, formData: FormData) => Promise<ActionState>;
}

export function FormDialog({ triggerContent, triggerClassName, title, description, ...formProps }: FormDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger className={triggerClassName}>{triggerContent}</DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">{description}</DialogDescription>
        {/* Unmounted with the popup, so each opening starts from a clean state */}
        <DialogForm {...formProps} />
      </DialogContent>
    </Dialog>
  );
}

type DialogFormProps = Pick<FormDialogProps, 'fieldName' | 'fieldLabel' | 'fieldType' | 'submitLabel' | 'submitForm'>;

function DialogForm({ fieldName, fieldLabel, fieldType, submitLabel, submitForm }: DialogFormProps) {
  const [actionState, formAction, isPending] = useActionState<ActionState, FormData>(submitForm, { status: 'idle', message: '' });
  const [fieldText, setFieldText] = useState('');
  const fieldId = useId();
  const messageId = useId();
  const hasError = actionState.status === 'error';

  const fieldProps = {
    id: fieldId,
    name: fieldName,
    value: fieldText,
    'aria-invalid': hasError,
    'aria-describedby': messageId,
    className: 'w-full rounded-lg border border-neutral-500 bg-white px-3 py-2.5 text-base text-ink md:text-sm',
  };

  return (
    <form action={formAction} noValidate className="mt-4 flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">
        {fieldLabel}
      </label>
      {fieldType === 'textarea' ? (
        <textarea {...fieldProps} rows={4} onChange={(event) => setFieldText(event.target.value)} />
      ) : (
        <input {...fieldProps} type="email" autoComplete="off" onChange={(event) => setFieldText(event.target.value)} />
      )}

      <p id={messageId} role="status" className={hasError ? 'text-sm text-red-700' : 'text-sm text-green-800'}>
        {actionState.message}
      </p>

      <div className="flex justify-end gap-2">
        <DialogClose render={<Button variant="secondary" className="h-11 md:h-9" />}>Close</DialogClose>
        <Button type="submit" disabled={isPending} className="h-11 md:h-9">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
