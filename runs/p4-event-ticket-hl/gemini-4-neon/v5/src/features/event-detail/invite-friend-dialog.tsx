'use client';

import { Forward } from 'lucide-react';
import { type FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { inviteFriendAction } from '@/features/event-detail/actions';

interface InviteFriendDialogProps {
  slug: string;
  eventTitle: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({
  slug,
  eventTitle,
  invitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [invitedMessage, setInvitedMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
      setInvitedMessage(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInvitedMessage(null);

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    startTransition(async () => {
      const result = await inviteFriendAction({ slug, email: trimmed });
      if (!result.ok) {
        setError(result.error ?? 'Failed to send invitation.');
        return;
      }

      setEmail('');
      setInvitedMessage(`Invitation sent to ${result.data?.invitedEmail ?? trimmed}.`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#efeff1] px-3 text-[13px] font-medium text-[#464a50] transition-colors hover:bg-[#e5e5e9] hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:h-[30px]"
      >
        <Forward className="size-[14px] stroke-[1.9]" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)]">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Send an invitation to join {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="block text-xs font-medium text-[#5c6168]"
            >
              Friend&apos;s Email
            </label>
            <input
              id="invite-friend-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@example.com"
              aria-invalid={error ? 'true' : undefined}
              className="mt-1.5 h-11 w-full rounded-lg border border-black/12 bg-white px-3 text-sm text-[#131517] placeholder:text-[#6b7078] focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 md:h-9"
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}

          {invitedMessage ? (
            <p
              role="status"
              className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
            >
              {invitedMessage}
            </p>
          ) : null}

          {invitedEmails.length > 0 ? (
            <div className="rounded-lg bg-[#f3f5f7] px-3 py-2 text-xs text-[#5c6168]">
              <p className="font-medium text-[#131517]">Invited</p>
              <ul className="mt-1 space-y-0.5">
                {invitedEmails.map((invited) => (
                  <li key={invited}>{invited}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose render={<Button variant="secondary" type="button" />}>
              Close
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
