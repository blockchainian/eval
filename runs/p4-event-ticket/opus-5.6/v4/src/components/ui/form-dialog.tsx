'use client';

import { useActionState, useId, type ComponentProps, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { settleAction } from '@/lib/actions/settle-action';
import type { ActionResult } from '@/types/action-result';
import { cn } from '@/utils/cn';

interface FormDialogFormProps {
  title: string;
  description: string;
  submitLabel: string;
  successMessage: string;
  submitAction: (formData: FormData) => Promise<ActionResult>;
  /** The single field of the form, rendered as an input or a textarea. */
  field: { name: string; label: string } & (
    | ({ control: 'input' } & Pick<
        ComponentProps<'input'>,
        'type' | 'autoComplete' | 'placeholder'
      >)
    | ({ control: 'textarea' } & Pick<ComponentProps<'textarea'>, 'placeholder'>)
  );
}

interface FormDialogProps extends FormDialogFormProps {
  /** Extra content shown below the form. */
  footer?: ReactNode;
  triggerClassName?: string;
  /** Content of the button that opens the dialog. */
  children: ReactNode;
}

/** A button that opens a single-field form and reports the server's validation result. */
export function FormDialog({
  triggerClassName,
  footer,
  children,
  ...formProps
}: FormDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className={triggerClassName}>{children}</DialogTrigger>
      <DialogContent>
        <FormDialogForm {...formProps} />
        {footer}
      </DialogContent>
    </Dialog>
  );
}

interface FormSubmission {
  result: ActionResult | null;
  submittedText: string;
}

function FormDialogForm({
  title,
  description,
  submitLabel,
  successMessage,
  submitAction,
  field,
}: FormDialogFormProps) {
  const fieldId = useId();
  const errorId = useId();
  const [submission, submitForm, isPending] = useActionState(
    async (_previous: FormSubmission, formData: FormData): Promise<FormSubmission> => ({
      result: await settleAction(submitAction(formData)),
      submittedText: String(formData.get(field.name) ?? ''),
    }),
    { result: null, submittedText: '' },
  );

  if (submission.result?.status === 'success') {
    return (
      <>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription role="status" className="mt-2">
          {successMessage}
        </DialogDescription>
        <DialogClose render={<Button size="lg" className="mt-5 w-full" />}>Done</DialogClose>
      </>
    );
  }

  const errorMessage = submission.result?.message;
  const { control, label, ...controlProps } = field;
  const sharedControlProps = {
    id: fieldId,
    defaultValue: submission.submittedText,
    'aria-invalid': Boolean(errorMessage),
    'aria-describedby': errorMessage ? errorId : undefined,
    className: cn(
      'mt-1.5 w-full rounded-lg border border-field bg-white px-3 py-2.5 text-base text-primary outline-none placeholder:text-tertiary focus-visible:ring-2 focus-visible:ring-primary',
      errorMessage && 'border-red-700',
    ),
  };

  return (
    <form action={submitForm} noValidate>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription className="mt-1.5">{description}</DialogDescription>

      <label htmlFor={fieldId} className="mt-4 block text-sm font-medium text-primary">
        {label}
      </label>
      {control === 'input' ? (
        <input {...controlProps} {...sharedControlProps} />
      ) : (
        <textarea rows={4} {...controlProps} {...sharedControlProps} />
      )}
      {errorMessage && (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-700">
          {errorMessage}
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2">
        <DialogClose render={<Button variant="secondary" size="lg" />}>Cancel</DialogClose>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? 'Sending…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
