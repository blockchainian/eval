import { Forward } from 'lucide-react';
import { contactHost, sendInvite, submitReport } from '@/features/event/mutations';
import { EventFormDialog } from '@/features/event/event-form-dialog';
import { registrationControl } from '@/features/event/registration-control';

const fieldClass = 'mt-2 min-h-11 w-full rounded-lg border border-neutral-500 px-3 py-2';
const communityTrigger = 'min-h-11 text-left text-sm text-[var(--text-secondary)] hover:underline md:min-h-6';

export function InviteFriendDialog({ slug }: { slug: string }) {
  return (
    <EventFormDialog
      title="Invite a Friend"
      trigger={<><Forward size={16} aria-hidden />Invite a Friend</>}
      triggerClassName={`${registrationControl} md:ml-auto`}
      submitLabel="Send Invite"
      successMessage="Invitation sent."
      submit={sendInvite.bind(null, slug)}
    >
      <label className="text-sm font-medium">
        Friend’s email
        <input type="email" name="email" autoComplete="off" className={fieldClass} />
      </label>
    </EventFormDialog>
  );
}

export function ContactHostDialog({ slug }: { slug: string }) {
  return (
    <EventFormDialog title="Contact the Host" trigger="Contact the Host" triggerClassName={communityTrigger} submitLabel="Send Message" successMessage="Message sent." submit={contactHost.bind(null, slug)}>
      <label className="text-sm font-medium">
        Message
        <textarea name="message" rows={3} maxLength={4000} className={fieldClass} />
      </label>
    </EventFormDialog>
  );
}

export function ReportEventDialog({ slug }: { slug: string }) {
  return (
    <EventFormDialog title="Report Event" trigger="Report Event" triggerClassName={communityTrigger} submitLabel="Submit Report" successMessage="Report submitted." submit={submitReport.bind(null, slug)}>
      <label className="text-sm font-medium">
        Reason
        <textarea name="reason" rows={3} maxLength={4000} className={fieldClass} />
      </label>
    </EventFormDialog>
  );
}
