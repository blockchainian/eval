'use client';

import { Share } from 'lucide-react';
import { type FormEvent, type ReactElement, useId, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { contactHost, submitReport, sendInvite } from './actions';
import { DialogHeading } from './dialog-heading';

type MutationDialogProps = {
  title: string;
  trigger: ReactElement;
  submitLabel: string;
  description?: string;
  field?: { label: string; type: 'email' | 'textarea' };
  successMessage?: string;
  submit: (value: FormDataEntryValue | null) => Promise<{ error: string | null }>;
};

const fieldClass = 'w-full rounded-lg border border-neutral-300 bg-white p-3 text-sm';
const textTriggerClass = 'min-h-11 text-left text-sm text-neutral-600 underline-offset-4 hover:text-neutral-950 hover:underline';

export function MutationDialog({
  title, trigger, submitLabel, description, field, successMessage, submit,
}: MutationDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const errorId = useId();
  const fieldProps = {
    name: 'value',
    required: true,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? errorId : undefined,
    className: fieldClass,
  };

  function changeOpen(next: boolean) {
    if (!pending) {
      setOpen(next);
      setError(undefined);
      setSaved(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('value');
    setError(undefined);

    startTransition(async () => {
      const result = await submit(value);
      if (result.error) {
        setError(result.error);
        return;
      }

      if (successMessage) {
        setSaved(true);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeading title={title} />
        {description && <DialogDescription className="mb-4">{description}</DialogDescription>}
        {saved ? (
          <>
            <p role="status" className="mb-4 text-sm text-neutral-700">{successMessage}</p>
            <DialogClose className={buttonVariants({ size: 'lg', className: 'w-full' })}>Done</DialogClose>
          </>
        ) : (
          <form className="grid gap-3" onSubmit={onSubmit} noValidate aria-busy={pending}>
            {field && (
              <label className="grid gap-1.5 text-sm font-medium">
                {field.label}
                {field.type === 'email' ? (
                  <input {...fieldProps} type="email" autoComplete="email" />
                ) : (
                  <textarea {...fieldProps} rows={4} />
                )}
              </label>
            )}
            {error && <p id={errorId} className="text-sm text-red-800" role="alert">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {!field && <DialogClose render={<Button size="lg" variant="secondary" disabled={pending} />}>Keep Registration</DialogClose>}
              <Button size="lg" variant={field ? 'default' : 'destructive'} type="submit" disabled={pending}>
                {submitLabel}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function InviteFriend({ slug }: { slug: string }) {
  return (
    <MutationDialog
      trigger={<Button className="ml-auto h-11 md:h-10" variant="secondary"><Share aria-hidden="true" size={16} /> Invite a Friend</Button>}
      title="Invite a Friend"
      field={{ label: 'Email', type: 'email' }}
      submitLabel="Send Invite"
      submit={(value) => sendInvite(slug, value)}
      successMessage="Invitation sent."
    />
  );
}

export function ContactHost({ slug }: { slug: string }) {
  return (
    <MutationDialog
      trigger={<button className={textTriggerClass}>Contact the Host</button>}
      title="Contact the Host"
      field={{ label: 'Message', type: 'textarea' }}
      submitLabel="Send Message"
      submit={(value) => contactHost(slug, value)}
      successMessage="Message sent."
    />
  );
}

export function ReportEvent({ slug }: { slug: string }) {
  return (
    <MutationDialog
      trigger={<button className={textTriggerClass}>Report Event</button>}
      title="Report Event"
      field={{ label: 'Reason', type: 'textarea' }}
      submitLabel="Submit Report"
      submit={(value) => submitReport(slug, value)}
      successMessage="Report submitted."
    />
  );
}

