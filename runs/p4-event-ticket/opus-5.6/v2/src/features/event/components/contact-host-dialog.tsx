'use client';

import { SubmissionDialog } from '@/components/domain/submission-dialog';
import { sendHostMessageAction } from '@/features/event/actions';

export function ContactHostDialog() {
  return (
    <SubmissionDialog
      triggerClassName="cursor-pointer rounded text-sm leading-[21px] font-medium text-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:min-h-11"
      triggerContent="Contact the Host"
      title="Contact the Host"
      description="Send a message to the event hosts."
      fieldLabel="Message"
      submitLabel="Send Message"
      submitAction={sendHostMessageAction}
      renderField={(fieldProps) => (
        <textarea {...fieldProps} name="message" rows={4} required />
      )}
    />
  );
}
