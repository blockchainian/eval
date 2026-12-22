'use client';

import { useActionState, useId } from 'react';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';
import { IDLE_MUTATION_RESULT, type MutationResult } from '@/types/mutation-result';

interface EventFeedbackFormProps {
  eventSlug: string;
  fieldName: string;
  fieldLabel: string;
  submitLabel: string;
  successMessage: string;
  submitFeedbackAction: (
    previousResult: MutationResult,
    formData: FormData,
  ) => Promise<MutationResult>;
}

export function EventFeedbackForm({
  eventSlug,
  fieldName,
  fieldLabel,
  submitLabel,
  successMessage,
  submitFeedbackAction,
}: EventFeedbackFormProps) {
  const [result, submitAction, isSubmitting] = useActionState(
    submitFeedbackAction,
    IDLE_MUTATION_RESULT,
  );
  const fieldId = useId();
  const errorId = useId();
  const hasError = result.status === 'error';

  if (result.status === 'success') {
    return (
      <div className="mt-4 grid gap-4">
        <p role="status" className="text-sm text-secondary">
          {successMessage}
        </p>
        <DialogClose render={<Button size="lg" autoFocus />}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form action={submitAction} noValidate className="mt-4 grid gap-2">
      <input type="hidden" name="eventSlug" value={eventSlug} />

      <label htmlFor={fieldId} className="text-sm font-medium">
        {fieldLabel}
      </label>
      <textarea
        id={fieldId}
        name={fieldName}
        rows={4}
        required
        defaultValue={hasError ? result.submittedText : undefined}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        className="w-full resize-none rounded-lg border border-control-border bg-elevated px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/70 aria-invalid:border-danger"
      />
      {hasError && (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {result.errorMessage}
        </p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        <DialogClose render={<Button variant="soft" size="lg" />}>Cancel</DialogClose>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
