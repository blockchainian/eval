'use client';

import { SubmissionDialog } from '@/components/domain/submission-dialog';
import { reportEventAction } from '@/features/event/actions';

export function ReportEventDialog() {
  return (
    <SubmissionDialog
      triggerClassName="cursor-pointer rounded text-sm leading-[21px] font-medium text-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:min-h-11"
      triggerContent="Report Event"
      title="Report Event"
      description="Tell us what is wrong with this event."
      fieldLabel="Reason"
      submitLabel="Submit Report"
      submitAction={reportEventAction}
      renderField={(fieldProps) => (
        <textarea {...fieldProps} name="reason" rows={4} required />
      )}
    />
  );
}
