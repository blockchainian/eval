'use client';

import { InviteArrowIcon } from '@/components/icons/event-icons';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/form-dialog';
import { inviteFriend } from '@/features/registration/actions';

export function InviteFriendDialog({ eventSlug }: { eventSlug: string }) {
  return (
    <FormDialog
      trigger={
        <Button variant="secondary" className="max-sm:grow sm:ml-auto">
          <InviteArrowIcon width={14} height={14} />
          Invite a Friend
        </Button>
      }
      title="Invite a Friend"
      description="We will email your friend an invitation to this event."
      fieldLabel="Email address"
      submitLabel="Send Invite"
      successMessage="Invitation sent. Your friend will receive an email shortly."
      renderControl={(controlProps) => (
        <input {...controlProps} type="email" name="email" autoComplete="off" />
      )}
      submitForm={(formData) => inviteFriend(eventSlug, String(formData.get('email')))}
    />
  );
}
