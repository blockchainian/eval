'use client';

import { TextFormDialog } from '@/components/ui/text-form-dialog';
import { submitEventReport } from '@/features/support/actions/support-actions';

export function ReportEventDialog() {
  return (
    <TextFormDialog
      title="Report Event"
      description="Tell us what is wrong with this event."
      fieldLabel="Reason"
      fieldType="textarea"
      submitLabel="Submit Report"
      submitText={submitEventReport}
      triggerClassName="inline-flex items-center rounded-sm text-sm font-medium text-[var(--text-tertiary)] outline-none transition-colors hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900 motion-reduce:transition-none max-md:min-h-11"
      triggerContent="Report Event"
    />
  );
}
