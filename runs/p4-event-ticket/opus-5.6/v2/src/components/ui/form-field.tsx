'use client';

import { useId, type ReactNode } from 'react';

interface FormControlProps {
  id: string;
  className: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FormFieldProps {
  label: string;
  errorMessage?: string;
  children: (controlProps: FormControlProps) => ReactNode;
}

export function FormField({ label, errorMessage, children }: FormFieldProps) {
  const controlId = useId();
  const errorId = `${controlId}-error`;
  const hasError = errorMessage !== undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={controlId} className="text-sm font-medium text-primary">
        {label}
      </label>

      {children({
        id: controlId,
        className:
          'min-h-11 w-full rounded-lg border border-neutral-500 bg-white px-3 py-2 text-base text-primary outline-none transition-colors focus-visible:border-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900/20 aria-invalid:border-red-600 md:text-sm',
        'aria-invalid': hasError,
        'aria-describedby': hasError ? errorId : undefined,
      })}

      {hasError && (
        <p id={errorId} role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
