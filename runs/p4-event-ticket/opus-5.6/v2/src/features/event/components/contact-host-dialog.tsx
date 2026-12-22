'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogSuccess,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { contactHost } from '@/features/event/actions/contact-host';

function ContactHostForm() {
  const [submission, submitForm, isPending] = useActionState(contactHost, { status: 'idle' });

  if (submission.status === 'success') {
    return <DialogSuccess>Your message has been sent to the host.</DialogSuccess>;
  }

  return (
    <form action={submitForm} noValidate className="mt-4 flex flex-col gap-4">
      <FormField
        label="Message"
        errorMessage={submission.status === 'error' ? submission.message : undefined}
      >
        {(controlProps) => (
          <textarea
            {...controlProps}
            name="message"
            rows={4}
            required
            defaultValue={submission.status === 'error' ? submission.submittedText : ''}
          />
        )}
      </FormField>

      <Button type="submit" size="lg" disabled={isPending}>
        Send Message
      </Button>
    </form>
  );
}

export function ContactHostDialog() {
  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer rounded-sm text-sm text-secondary transition-colors hover:text-primary max-md:min-h-11">
        Contact the Host
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Contact the Host</DialogTitle>
        <DialogDescription className="mt-1">Have a question about the event? Send the host a message.</DialogDescription>
        <ContactHostForm />
      </DialogContent>
    </Dialog>
  );
}
