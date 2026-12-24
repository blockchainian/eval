'use client';

import { TextFormDialog } from '@/components/ui/text-form-dialog';
import { contactHost } from '@/features/support/actions/support-actions';

export function ContactHostDialog() {
  return (
    <TextFormDialog
      title="Contact the Host"
      description="Send the host a question about this event."
      fieldLabel="Message"
      fieldType="textarea"
      submitLabel="Send Message"
      submitText={contactHost}
      triggerClassName="inline-flex items-center rounded-sm text-sm font-medium text-[var(--text-tertiary)] outline-none transition-colors hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900 motion-reduce:transition-none max-md:min-h-11"
      triggerContent="Contact the Host"
    />
  );
}
