'use client';

import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/form-dialog';
import { submitEventReport } from '@/features/event/actions';

export function ReportEventDialog({ eventSlug }: { eventSlug: string }) {
  return (
    <FormDialog
      trigger={
        <Button variant="ghost" className="-ml-1 px-1 md:h-6">
          Report Event
        </Button>
      }
      title="Report Event"
      description="Tell us what is wrong with this event."
      fieldLabel="Reason"
      submitLabel="Submit Report"
      successMessage="Report submitted. Thank you for letting us know."
      renderControl={(controlProps) => <textarea {...controlProps} name="reason" rows={4} />}
      submitForm={(formData) => submitEventReport(eventSlug, String(formData.get('reason')))}
    />
  );
}
