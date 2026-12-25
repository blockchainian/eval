'use client';

import { ShareArrowIcon } from '@/components/icons/share-arrow-icon';
import { buttonVariants } from '@/components/ui/button';
import { TextFormDialog } from '@/components/ui/text-form-dialog';
import { inviteFriend } from '@/features/registration/actions/invite-friend';
import { cn } from '@/utils/cn';

interface InviteFriendDialogProps {
  invitedEmails: string[];
}

export function InviteFriendDialog({ invitedEmails }: InviteFriendDialogProps) {
  return (
    <TextFormDialog
      title="Invite a Friend"
      description="Send a friend an invitation to this event."
      fieldLabel="Email address"
      fieldType="email"
      submitLabel="Send Invite"
      submitText={inviteFriend}
      triggerClassName={cn(
        buttonVariants({ variant: 'secondary' }),
        'h-[30px] cursor-pointer gap-1.5 rounded-lg bg-[var(--surface-control)] px-[11px] text-sm text-[var(--text-secondary)] focus-visible:ring-neutral-900 motion-reduce:transition-none max-md:h-11',
      )}
      triggerContent={
        <>
          <ShareArrowIcon className="size-4" />
          Invite a Friend
        </>
      }
    >
      {invitedEmails.length > 0 && (
        <section className="mt-4">
          <h3 className="text-sm font-medium text-neutral-800">Invited friends</h3>

          <ul className="mt-1 max-h-32 overflow-y-auto text-sm text-neutral-600">
            {invitedEmails.map((invitedEmail) => (
              <li key={invitedEmail} className="py-1 break-words">
                {invitedEmail}
              </li>
            ))}
          </ul>
        </section>
      )}
    </TextFormDialog>
  );
}
