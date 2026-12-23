'use client';

import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/form-dialog';
import { submitHostMessage } from '@/features/event/actions';

export function ContactHostDialog({ eventSlug }: { eventSlug: string }) {
  return (
    <FormDialog
      trigger={
        <Button variant="ghost" className="-ml-1 px-1 md:h-6">
          Contact the Host
        </Button>
      }
      title="Contact the Host"
      description="Have a question about the event? Send the host a message."
      fieldLabel="Message"
      submitLabel="Send Message"
      successMessage="Message sent. The host will get back to you."
      renderControl={(controlProps) => <textarea {...controlProps} name="message" rows={4} />}
      submitForm={(formData) =>
        submitHostMessage(eventSlug, String(formData.get('message')))
      }
    />
  );
}
