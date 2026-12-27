'use client';

import { Field } from '@base-ui/react/field';
import type { ReactElement } from 'react';

interface FormFieldProps {
  name: string;
  label: string;
  errorMessage?: string;
  /** Element rendered as the control, such as `<input type="email" />` or `<textarea />`. */
  control: ReactElement;
}

/** Labelled form control that announces a server-side validation error. */
export function FormField({ name, label, errorMessage, control }: FormFieldProps) {
  return (
    <Field.Root name={name} invalid={Boolean(errorMessage)} className="flex flex-col gap-1.5">
      <Field.Label className="text-sm font-medium text-primary">{label}</Field.Label>

      <Field.Control
        render={control}
        className="min-h-11 w-full rounded-lg border border-neutral-500 bg-white px-3 py-2.5 text-base text-primary outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/60 data-[invalid]:border-red-700"
      />

      <Field.Error match={Boolean(errorMessage)} role="alert" className="text-sm text-red-700">
        {errorMessage}
      </Field.Error>
    </Field.Root>
  );
}
