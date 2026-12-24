'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';
import type { SubmissionState } from '@/types/action';

export const submissionFieldClassName =
  'w-full rounded-lg border border-neutral-500 bg-white px-3 py-2 text-base text-ink transition-colors outline-none placeholder:text-ink-secondary focus-visible:border-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900/20 aria-invalid:border-red-600 md:text-sm';

interface SubmissionFieldProps {
  id: string;
  defaultValue: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface SubmissionFormProps {
  action: (previous: SubmissionState, formData: FormData) => Promise<SubmissionState>;
  label: string;
  submitLabel: string;
  successMessage: string;
  renderField: (fieldProps: SubmissionFieldProps) => ReactNode;
}

/** Single-field form for use inside a dialog: shows a field error or a success confirmation. */
export function SubmissionForm({
  action,
  label,
  submitLabel,
  successMessage,
  renderField,
}: SubmissionFormProps) {
  const [state, formAction, isPending] = useActionState(action, { status: 'idle' });
  const fieldId = useId();
  const errorId = useId();

  if (state.status === 'success') {
    return (
      <div className="mt-4 space-y-4">
        <p role="status" className="text-sm text-ink">
          {successMessage}
        </p>
        <DialogClose render={<Button className="w-full" autoFocus />}>Done</DialogClose>
      </div>
    );
  }

  const hasError = state.status === 'error';

  return (
    <form action={formAction} noValidate className="mt-4 space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
          {label}
        </label>
        {renderField({
          id: fieldId,
          defaultValue: hasError ? state.submittedText : '',
          'aria-invalid': hasError,
          'aria-describedby': hasError ? errorId : undefined,
        })}
        {hasError && (
          <p id={errorId} role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={isPending} focusableWhenDisabled>
        {submitLabel}
      </Button>
    </form>
  );
}
