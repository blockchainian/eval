'use client';

import { useActionState, useId, useState, type ReactElement, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ActionState } from '@/types/action-state';

export interface FormDialogField {
  name: string;
  label: string;
  kind: 'email' | 'textarea';
  placeholder?: string;
}

export interface FormDialogProps {
  trigger: ReactElement;
  triggerLabel: ReactNode;
  title: string;
  description: string;
  field: FormDialogField;
  submitLabel: string;
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
}

const IDLE_STATE: ActionState = { status: 'idle' };

const FIELD_CLASS_NAME =
  'w-full rounded-lg border border-line-strong bg-elevated px-3 text-[15px] text-ink placeholder:text-ink-tertiary outline-none focus-visible:border-ink/40 focus-visible:ring-2 focus-visible:ring-ink/15';

/**
 * Dialog with a single-field form bound to a server action.
 * Each opening starts with a fresh form state.
 */
export function FormDialog({ trigger, triggerLabel, ...bodyProps }: FormDialogProps) {
  const [session, setSession] = useState(0);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          setSession((value) => value + 1);
        }
      }}
    >
      <DialogTrigger render={trigger}>{triggerLabel}</DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <FormDialogBody key={session} {...bodyProps} />
      </DialogContent>
    </Dialog>
  );
}

function FormDialogBody({
  title,
  description,
  field,
  submitLabel,
  action,
}: Omit<FormDialogProps, 'trigger' | 'triggerLabel'>) {
  const [state, formAction, isPending] = useActionState(action, IDLE_STATE);
  const fieldId = useId();
  const messageId = useId();

  if (state.status === 'success') {
    return (
      <div className="flex flex-col gap-4">
        <DialogTitle>{title}</DialogTitle>
        <p role="status" className="text-sm text-ink-secondary">
          {state.message}
        </p>
        <DialogClose render={<Button className="self-end" />}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="text-ink-secondary">{description}</DialogDescription>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">
          {field.label}
        </label>
        {field.kind === 'textarea' ? (
          <textarea
            id={fieldId}
            name={field.name}
            required
            rows={4}
            placeholder={field.placeholder}
            aria-describedby={state.status === 'error' ? messageId : undefined}
            className={`${FIELD_CLASS_NAME} resize-none py-2`}
          />
        ) : (
          <input
            id={fieldId}
            name={field.name}
            type="email"
            required
            autoComplete="email"
            placeholder={field.placeholder}
            aria-describedby={state.status === 'error' ? messageId : undefined}
            className={`${FIELD_CLASS_NAME} h-11`}
          />
        )}
        {state.status === 'error' ? (
          <p id={messageId} role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        ) : null}
      </div>

      <div className="flex justify-end gap-2">
        <DialogClose render={<Button variant="secondary" />}>Cancel</DialogClose>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Sending…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
