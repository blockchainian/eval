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
import {
  IDLE_ACTION_STATE,
  type FormAction,
} from '@/features/event/actions/action-state';
import { cn } from '@/utils/cn';

interface FormDialogField {
  name: string;
  label: string;
  type: 'email' | 'textarea';
  placeholder: string;
}

interface FormDialogProps {
  trigger: ReactNode;
  triggerClassName: string;
  title: string;
  description: string;
  field: FormDialogField;
  submitLabel: string;
  action: FormAction;
  children?: ReactNode;
}

const inputClass =
  'w-full rounded-lg border border-neutral-300 bg-elevated px-3 text-base text-ink outline-none placeholder:text-ink-tertiary focus-visible:border-neutral-500 focus-visible:ring-2 focus-visible:ring-neutral-900/10 aria-[invalid=true]:border-red-600 md:text-sm';

function FormDialogBody({
  field,
  submitLabel,
  action,
}: Pick<FormDialogProps, 'field' | 'submitLabel' | 'action'>) {
  const [state, formAction, isPending] = useActionState(action, IDLE_ACTION_STATE);
  const inputId = useId();
  const feedbackId = useId();
  const isInvalid = state.status === 'error';

  const sharedProps = {
    id: inputId,
    name: field.name,
    placeholder: field.placeholder,
    'aria-invalid': isInvalid,
    'aria-describedby': state.status === 'idle' ? undefined : feedbackId,
  };

  return (
    <form action={formAction} noValidate className="mt-4 flex flex-col gap-3">
      <label htmlFor={inputId} className="text-sm font-medium text-ink">
        {field.label}
      </label>
      {field.type === 'textarea' ? (
        <textarea {...sharedProps} rows={4} className={cn(inputClass, 'resize-none py-2')} />
      ) : (
        <input
          {...sharedProps}
          type="email"
          autoComplete="email"
          className={cn(inputClass, 'h-11 md:h-9')}
        />
      )}

      <p
        id={feedbackId}
        role={isInvalid ? 'alert' : 'status'}
        className={cn(
          'min-h-5 text-sm',
          isInvalid ? 'text-red-700' : 'text-emerald-800',
        )}
      >
        {state.message}
      </p>

      <div className="flex justify-end gap-2">
        <DialogClose className="inline-flex h-11 items-center rounded-lg px-3.5 text-sm font-medium text-ink-secondary hover:bg-control md:h-9">
          Close
        </DialogClose>
        <Button type="submit" disabled={isPending} className="h-11 md:h-9">
          {isPending ? 'Sending…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function FormDialog({
  trigger,
  triggerClassName,
  title,
  description,
  field,
  submitLabel,
  action,
  children,
}: FormDialogProps) {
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
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">{description}</DialogDescription>
        {children}
        <FormDialogBody key={session} field={field} submitLabel={submitLabel} action={action} />
      </DialogContent>
    </Dialog>
  );
}
