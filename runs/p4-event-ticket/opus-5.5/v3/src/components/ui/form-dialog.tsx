'use client';

import {
  startTransition,
  useActionState,
  useId,
  useState,
  type SubmitEvent,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogCloseIconButton,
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

export interface FormDialogProps {
  trigger: ReactNode;
  triggerClassName?: string;
  title: string;
  description: string;
  field: FormDialogField;
  submitLabel: string;
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  children?: ReactNode;
}

const controlClassName =
  'w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-secondary outline-none transition-colors focus-visible:border-neutral-400 focus-visible:ring-2 focus-visible:ring-neutral-900/15 aria-invalid:border-red-600 max-md:min-h-11';

/**
 * A dialog with a single-field form backed by a Server Action. Validation and
 * API errors returned by the action render inline next to the field.
 */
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
  const [formKey, setFormKey] = useState(0);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          setFormKey((key) => key + 1);
        }
      }}
    >
      <DialogTrigger className={triggerClassName}>{trigger}</DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
          <DialogCloseIconButton className="-mt-1 -mr-1" />
        </div>
        <FormDialogBody
          key={formKey}
          field={field}
          submitLabel={submitLabel}
          action={action}
        />
        {children}
      </DialogContent>
    </Dialog>
  );
}

function FormDialogBody({
  field,
  submitLabel,
  action,
}: Pick<FormDialogProps, 'field' | 'submitLabel' | 'action'>) {
  const [value, setValue] = useState('');
  const [state, dispatch, isPending] = useActionState(
    async (previous: ActionState, formData: FormData) => {
      const result = await action(previous, formData);
      if (result.status === 'success') {
        setValue('');
      }

      return result;
    },
    IDLE_ACTION_STATE,
  );
  const fieldId = useId();
  const messageId = useId();
  const hasError = state.status === 'error';

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  const controlProps = {
    id: fieldId,
    name: field.name,
    value,
    placeholder: field.placeholder,
    'aria-invalid': hasError || undefined,
    'aria-describedby': state.status === 'idle' ? undefined : messageId,
    className: controlClassName,
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">
        {field.label}
      </label>
      {field.kind === 'textarea' ? (
        <textarea
          {...controlProps}
          rows={4}
          onChange={(event) => setValue(event.target.value)}
          className={cn(controlProps.className, 'resize-none')}
        />
      ) : (
        <input
          {...controlProps}
          type="email"
          autoComplete="email"
          inputMode="email"
          onChange={(event) => setValue(event.target.value)}
        />
      )}
      <p
        id={messageId}
        role={hasError ? 'alert' : 'status'}
        className={cn(
          'min-h-5 text-sm',
          hasError ? 'text-red-700' : 'text-emerald-800',
        )}
      >
        {state.status === 'idle' ? null : state.message}
      </p>
      <div className="flex justify-end gap-2 max-md:gap-3">
        <DialogClose className="inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-control hover:text-ink max-md:h-11">
          Close
        </DialogClose>
        <Button type="submit" disabled={isPending} className="max-md:h-11">
          {isPending ? 'Sending…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
