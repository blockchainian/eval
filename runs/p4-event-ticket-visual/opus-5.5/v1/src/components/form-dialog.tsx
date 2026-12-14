'use client';

import { useActionState, useId, useState, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { IDLE_ACTION_RESULT, type ActionResult } from '@/types/action-result';
import { cn } from '@/utils/cn';

export type FormDialogAction = (
  previous: ActionResult,
  formData: FormData,
) => Promise<ActionResult>;

interface FormDialogField {
  name: string;
  label: string;
  kind: 'email' | 'textarea';
  placeholder?: string;
}

interface FormDialogProps {
  trigger: ReactNode;
  triggerClassName?: string;
  title: string;
  description: string;
  field: FormDialogField;
  submitLabel: string;
  action: FormDialogAction;
}

const fieldClassName =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 text-[13.5px] text-ink placeholder:text-neutral-500 outline-none focus-visible:border-neutral-500 focus-visible:ring-2 focus-visible:ring-neutral-900/15';

export function FormDialog({
  trigger,
  triggerClassName,
  title,
  description,
  field,
  submitLabel,
  action,
}: FormDialogProps) {
  const [session, setSession] = useState(0);

  function handleOpenChange(open: boolean) {
    if (open) {
      setSession((value) => value + 1);
    }
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger className={triggerClassName}>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-lg">{title}</DialogTitle>
        <DialogDescription className="mt-1">{description}</DialogDescription>
        <FormDialogBody key={session} field={field} submitLabel={submitLabel} action={action} />
      </DialogContent>
    </Dialog>
  );
}

interface FormDialogBodyProps {
  field: FormDialogField;
  submitLabel: string;
  action: FormDialogAction;
}

function FormDialogBody({ field, submitLabel, action }: FormDialogBodyProps) {
  const [result, formAction, isPending] = useActionState(action, IDLE_ACTION_RESULT);
  const fieldId = useId();
  const errorId = useId();
  const hasError = result.status === 'error';

  if (result.status === 'success') {
    return (
      <div className="mt-4 flex flex-col gap-4">
        <p role="status" className="text-[13.5px] text-ink">
          {result.message}
        </p>
        <DialogClose className={cn(buttonVariants(), 'h-11 self-end md:h-9')}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-4 flex flex-col gap-2">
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
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? errorId : undefined}
          className={cn(fieldClassName, 'resize-y py-2')}
        />
      ) : (
        <input
          id={fieldId}
          name={field.name}
          type="email"
          required
          autoComplete="email"
          placeholder={field.placeholder}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? errorId : undefined}
          className={cn(fieldClassName, 'h-11')}
        />
      )}
      {hasError ? (
        <p id={errorId} role="alert" className="text-sm text-red-700">
          {result.message}
        </p>
      ) : null}
      <div className="mt-2 flex justify-end gap-2">
        <DialogClose className={cn(buttonVariants({ variant: 'ghost' }), 'h-11 md:h-9')}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={isPending} className="h-11 md:h-9">
          {isPending ? 'Sending…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
