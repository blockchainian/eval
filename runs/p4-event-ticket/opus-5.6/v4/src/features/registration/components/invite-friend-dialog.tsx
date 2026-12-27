import { buttonVariants } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/form-dialog';
import { inviteFriendAction } from '@/features/registration/actions';

export function InviteFriendDialog({ invitedEmails }: { invitedEmails: string[] }) {
  return (
    <FormDialog
      title="Invite a Friend"
      description="We’ll email them an invitation to this event."
      field={{
        name: 'email',
        label: 'Email address',
        control: 'input',
        type: 'email',
        autoComplete: 'email',
      }}
      submitLabel="Send Invite"
      successMessage="Your invitation has been sent."
      submitAction={inviteFriendAction}
      footer={invitedEmails.length > 0 && <InvitedEmails invitedEmails={invitedEmails} />}
      triggerClassName={buttonVariants({ variant: 'secondary', size: 'action' })}
    >
      <InviteIcon />
      Invite a Friend
    </FormDialog>
  );
}

function InvitedEmails({ invitedEmails }: { invitedEmails: string[] }) {
  return (
    <section aria-labelledby="invited-heading" className="mt-5 border-t border-subtle pt-4">
      <h3 id="invited-heading" className="text-sm font-medium text-secondary">
        Already invited
      </h3>
      <ul className="mt-1 text-sm wrap-anywhere">
        {invitedEmails.map((email) => (
          <li key={email}>{email}</li>
        ))}
      </ul>
    </section>
  );
}

function InviteIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      className="size-4"
    >
      <path d="M9 2.75 14.5 8 9 13v-2.75c-3.5 0-5.75.75-7.5 3C1.75 8.5 4.5 5.75 9 5.5V2.75Z" />
    </svg>
  );
}
