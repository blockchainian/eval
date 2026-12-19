'use client';

import { useId, useState, useTransition, type SubmitEvent, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { IDLE_ACTION_STATE, type ActionState } from '@/lib/actions/action-state';
import { cn } from '@/utils/cn';

type FormAction = (formData: FormData) => Promise<ActionState>;

interface TextFormDialogProps {
  trigger: ReactNode;
  triggerClassName?: string;
  title: string;
  description: string;
  field: {
    name: string;
    label: string;
    type: 'email' | 'textarea';
    placeholder?: string;
  };
  submitLabel: string;
  action: FormAction;
}

const fieldClassName =
  'w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] outline-none transition-shadow focus-visible:border-neutral-500 focus-visible:ring-2 focus-visible:ring-neutral-900/15 aria-[invalid=true]:border-[var(--text-danger)]';

/** A dialog holding one text field that submits to a Server Action. */
export function TextFormDialog({
  trigger,
  triggerClassName,
  title,
  description,
  field,
  submitLabel,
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
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle className="text-lg">{title}</DialogTitle>
        <DialogDescription className="mt-1 text-[var(--text-secondary)]">
          {description}
        </DialogDescription>
        <TextForm
          key={session}
          field={field}
          submitLabel={submitLabel}
          action={action}
        />
      </DialogContent>
    </Dialog>
  );
}

function TextForm({
  field,
  submitLabel,
  action,
}: Pick<TextFormDialogProps, 'field' | 'submitLabel' | 'action'>) {
  const [state, setState] = useState<ActionState>(IDLE_ACTION_STATE);
  const [isPending, startTransition] = useTransition();
  const fieldId = useId();
  const errorId = `${fieldId}-error`;
  const hasError = state.status === 'error';

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await action(formData);
      setState(result);

      if (result.status === 'success') {
        form.reset();
      }
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm font-medium text-[var(--text-primary)]">
        {field.label}
      </label>
      {field.type === 'textarea' ? (
        <textarea
          id={fieldId}
          name={field.name}
          rows={4}
          placeholder={field.placeholder}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={cn(fieldClassName, 'resize-none py-2.5 leading-relaxed')}
        />
      ) : (
        <input
          id={fieldId}
          name={field.name}
          type="email"
          autoComplete="email"
          placeholder={field.placeholder}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className={cn(fieldClassName, 'h-11')}
        />
      )}
      <div className="min-h-5 text-sm">
        {state.status === 'error' ? (
          <p id={errorId} role="alert" className="text-[var(--text-danger)]">
            {state.message}
          </p>
        ) : null}
        {state.status === 'success' ? (
          <p role="status" className="text-[var(--text-success)]">
            {state.message}
          </p>
        ) : null}
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
          Close
        </DialogClose>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? 'Sending…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
