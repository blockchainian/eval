'use client';

import { useActionState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogDismissButton,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ErrorMessage, TextArea } from '@/components/ui/text-field';
import { contactHostAction } from '@/features/event-support/actions';
import { cn } from '@/utils/cn';

export function ContactHostDialog({ eventSlug }: { eventSlug: string }) {
  return (
    <Dialog>
      <DialogTrigger className={cn(buttonVariants({ variant: 'ghost' }), '-ml-3.5')}>
        Contact the Host
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogDismissButton />
        <ContactHostForm eventSlug={eventSlug} />
      </DialogContent>
    </Dialog>
  );
}

function ContactHostForm({ eventSlug }: { eventSlug: string }) {
  const [formState, submitMessage, isPending] = useActionState(contactHostAction, {
    status: 'idle',
  });

  if (formState.status === 'success') {
    return (
      <div role="status">
        <DialogTitle className="pr-10">Message Sent</DialogTitle>
        <DialogDescription className="mt-1">The host has received your message.</DialogDescription>
        <DialogClose autoFocus className={cn(buttonVariants(), 'mt-5 w-full')}>
          Done
        </DialogClose>
      </div>
    );
  }

  const hasError = formState.status === 'error';

  return (
    <form action={submitMessage} noValidate>
      <DialogTitle className="pr-10">Contact the Host</DialogTitle>
      <DialogDescription className="mt-1">
        Ask a question or let the host know something.
      </DialogDescription>

      <input type="hidden" name="eventSlug" value={eventSlug} />

      <div className="mt-4 flex flex-col gap-1.5">
        <label htmlFor="host-message" className="text-sm font-medium">
          Message
        </label>
        <TextArea
          id="host-message"
          name="message"
          required
          defaultValue={hasError ? formState.submittedText : ''}
          aria-invalid={hasError}
          aria-describedby={hasError ? 'host-message-error' : undefined}
        />
        {hasError && (
          <ErrorMessage id="host-message-error">{formState.errorMessage}</ErrorMessage>
        )}
      </div>

      <Button type="submit" disabled={isPending} className="mt-4 w-full">
        {isPending ? 'Sending…' : 'Send Message'}
      </Button>
    </form>
  );
}
