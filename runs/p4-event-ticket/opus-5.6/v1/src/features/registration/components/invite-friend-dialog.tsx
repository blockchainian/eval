'use client';

import { Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { SubmissionForm, submissionFieldClassName } from '@/components/ui/submission-form';
import { inviteFriend } from '@/features/registration/actions';

export function InviteFriendDialog({ invitedEmails }: { invitedEmails: string[] }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="secondary" className="max-md:w-full" />}>
        <Share aria-hidden className="size-4" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a Friend</DialogTitle>
        </DialogHeader>
        <DialogDescription>{"We'll email them a link to this event."}</DialogDescription>

        <SubmissionForm
          action={inviteFriend}
          label="Friend's email"
          submitLabel="Send Invite"
          successMessage="Your invitation has been sent."
          renderField={(fieldProps) => (
            <input
              {...fieldProps}
              type="email"
              name="email"
              autoComplete="off"
              placeholder="friend@example.com"
              className={submissionFieldClassName}
            />
          )}
        />

        {invitedEmails.length > 0 && (
          <div className="mt-4 border-t border-hairline pt-4">
            <h3 className="text-sm font-medium text-ink">Already invited</h3>
            <ul className="mt-1 max-h-32 space-y-1 overflow-y-auto text-sm text-ink-secondary">
              {invitedEmails.map((invitedEmail) => (
                <li key={invitedEmail} className="truncate">
                  {invitedEmail}
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
