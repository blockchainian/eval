'use client';

import { useActionState, useId, type ReactElement } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { IDLE_ACTION_STATE, type ActionState } from '@/types/action-state';
import { cn } from '@/utils/cn';

export interface FormDialogField {
  name: string;
  label: string;
  kind: 'email' | 'textarea';
  placeholder?: string;
}

interface FormDialogProps {
  trigger: ReactElement;
  title: string;
  description: string;
  submitLabel: string;
  field: FormDialogField;
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
}

/** A dialog holding a single-field form backed by a Server Action. */
export function FormDialog({ trigger, title, ...formProps }: FormDialogProps) {
  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>{title}</DialogTitle>
        <FormDialogBody {...formProps} />
      </DialogContent>
    </Dialog>
  );
}

function FormDialogBody({
  description,
  submitLabel,
  field,
  action,
}: Omit<FormDialogProps, 'trigger' | 'title'>) {
  const [state, formAction, pending] = useActionState(action, IDLE_ACTION_STATE);
  const inputId = useId();
  const feedbackId = useId();
  const invalid = state.status === 'error';
  const defaultValue = state.status === 'error' ? state.value : undefined;
  const inputClassName = cn(
    'w-full rounded-xl border border-line bg-elevated px-3 py-2.5 text-sm text-fg placeholder:text-fg-secondary/80 outline-none transition-colors focus-visible:border-fg/30 focus-visible:ring-2 focus-visible:ring-fg/10',
    invalid && 'border-accent-event/60 focus-visible:border-accent-event',
  );
  const inputProps = {
    id: inputId,
    name: field.name,
    placeholder: field.placeholder,
    defaultValue,
    'aria-invalid': invalid || undefined,
    'aria-describedby': state.status === 'idle' ? undefined : feedbackId,
    className: inputClassName,
  };

  return (
    <>
      <DialogDescription className="mt-1 text-fg-secondary">{description}</DialogDescription>
      <form action={formAction} noValidate className="mt-4 flex flex-col gap-3">
        <label htmlFor={inputId} className="text-sm font-medium text-fg">
          {field.label}
        </label>
        {field.kind === 'textarea' ? (
          <textarea {...inputProps} rows={4} className={cn(inputProps.className, 'resize-none')} />
        ) : (
          <input {...inputProps} type="email" autoComplete="email" inputMode="email" />
        )}
        <p
          id={feedbackId}
          role={invalid ? 'alert' : 'status'}
          className={cn(
            'min-h-5 text-sm',
            invalid ? 'text-accent-event' : 'text-fg-secondary',
          )}
        >
          {state.status === 'idle' ? null : state.message}
        </p>
        <div className="flex justify-end gap-2">
          <DialogClose className={buttonVariants({ variant: 'ghost', className: 'max-md:h-11' })}>
            Close
          </DialogClose>
          <Button type="submit" disabled={pending} className="max-md:h-11">
            {pending ? 'Sending…' : submitLabel}
          </Button>
        </div>
      </form>
    </>
  );
}
