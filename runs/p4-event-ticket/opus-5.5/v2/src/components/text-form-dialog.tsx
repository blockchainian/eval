'use client';

import { X } from 'lucide-react';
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
import type { ActionResult } from '@/types/action-result';

interface TextFormDialogProps {
  trigger: ReactNode;
  triggerClassName?: string;
  title: string;
  description: string;
  fieldLabel: string;
  fieldType: 'email' | 'textarea';
  placeholder?: string;
  submitLabel: string;
  successMessage: string;
  action: (value: string) => Promise<ActionResult>;
}

type FormState = ActionResult | null;

export function TextFormDialog({
  trigger,
  triggerClassName,
  title,
  description,
  fieldLabel,
  fieldType,
  placeholder,
  submitLabel,
  successMessage,
  action,
}: TextFormDialogProps) {
  const [session, setSession] = useState(0);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          setSession((value) => value + 1);
        }
      }}
    >
      <DialogTrigger className={triggerClassName}>{trigger}</DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
          <DialogClose
            aria-label="Close dialog"
            className="-mt-1 -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-control hover:text-ink md:size-8"
          >
            <X className="size-4" aria-hidden />
          </DialogClose>
        </div>
        <TextForm
          key={session}
          fieldLabel={fieldLabel}
          fieldType={fieldType}
          placeholder={placeholder}
          submitLabel={submitLabel}
          successMessage={successMessage}
          action={action}
        />
      </DialogContent>
    </Dialog>
  );
}

function TextForm({
  fieldLabel,
  fieldType,
  placeholder,
  submitLabel,
  successMessage,
  action,
}: Pick<
  TextFormDialogProps,
  'fieldLabel' | 'fieldType' | 'placeholder' | 'submitLabel' | 'successMessage' | 'action'
>) {
  const fieldId = useId();
  const errorId = useId();
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (_previous, formData) => action(String(formData.get('value') ?? '')),
    null,
  );

  if (state?.ok) {
    return (
      <div className="mt-5 space-y-4">
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
          {successMessage}
        </p>
        <DialogClose className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-neutral-900 text-sm font-medium text-white transition-colors hover:bg-neutral-800 md:h-9">
          Done
        </DialogClose>
      </div>
    );
  }

  const fieldClassName =
    'w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-ink placeholder:text-neutral-500 outline-none transition-colors focus:border-neutral-500 focus-visible:ring-2 focus-visible:ring-neutral-900/15 aria-invalid:border-red-500';
  const describedBy = state && !state.ok ? errorId : undefined;

  return (
    <form action={formAction} className="mt-5 space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">
          {fieldLabel}
        </label>
        {fieldType === 'textarea' ? (
          <textarea
            id={fieldId}
            name="value"
            required
            rows={4}
            maxLength={1000}
            placeholder={placeholder}
            aria-invalid={Boolean(describedBy)}
            aria-describedby={describedBy}
            className={`${fieldClassName} resize-none py-2.5`}
          />
        ) : (
          <input
            id={fieldId}
            name="value"
            type="email"
            required
            autoComplete="email"
            placeholder={placeholder}
            aria-invalid={Boolean(describedBy)}
            aria-describedby={describedBy}
            className={`${fieldClassName} h-11 md:h-10`}
          />
        )}
        {state && !state.ok ? (
          <p id={errorId} role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        ) : null}
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? 'Sending…' : submitLabel}
      </Button>
    </form>
  );
}
