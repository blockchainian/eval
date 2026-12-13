'use client';

import { CircleCheck } from 'lucide-react';
import { useActionState, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/text-field';
import { idleFormState, type FormState } from '@/lib/form-state';

interface MessageDialogProps {
  triggerLabel: string;
  title: string;
  description: string;
  fieldName: string;
  fieldLabel: string;
  placeholder: string;
  submitLabel: string;
  successTitle: string;
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
}

export function MessageDialog(props: MessageDialogProps) {
  const [session, setSession] = useState(0);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          setSession((value) => value + 1);
        }
      }}
    >
      <DialogTrigger className="-mx-1 inline-flex min-h-11 cursor-pointer items-center rounded-md px-1 text-sm text-ink-secondary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30 md:min-h-8">
        {props.triggerLabel}
      </DialogTrigger>
      <DialogContent>
        <DialogCloseButton />
        <MessageForm key={session} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function MessageForm({
  title,
  description,
  fieldName,
  fieldLabel,
  placeholder,
  submitLabel,
  successTitle,
  action,
}: MessageDialogProps) {
  const [state, formAction, pending] = useActionState(action, idleFormState);
  const fieldId = useId();
  const errorId = useId();

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-start gap-3 pt-1" role="status">
        <CircleCheck aria-hidden className="size-6 text-ink" />
        <DialogTitle>{successTitle}</DialogTitle>
        <DialogDescription>{state.message}</DialogDescription>
        <DialogClose render={<Button variant="secondary" className="mt-2 w-full" />}>Done</DialogClose>
      </div>
    );
  }

  const error = state.status === 'error' ? state.message : null;

  return (
    <form action={formAction} noValidate className="flex flex-col">
      <DialogTitle className="pr-8">{title}</DialogTitle>
      <DialogDescription className="mt-1">{description}</DialogDescription>
      <label htmlFor={fieldId} className="mt-4 text-sm font-medium text-ink">
        {fieldLabel}
      </label>
      <Textarea
        id={fieldId}
        name={fieldName}
        placeholder={placeholder}
        maxLength={1000}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="mt-1.5"
      />
      <p id={errorId} aria-live="polite" className="min-h-5 pt-1 text-[13px] text-destructive">
        {error}
      </p>
      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending} focusableWhenDisabled>
          {pending ? 'Sending…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
