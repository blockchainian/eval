'use client';

import { CornerUpRight, X } from 'lucide-react';
import { useId, useState, useTransition } from 'react';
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
  eventTitle: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({
  eventTitle,
  invitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const inputId = useId();
  const errorId = useId();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const result = await inviteFriendAction(email);
      if (!result.ok) {
        setError(result.error ?? 'Unable to send invite.');
        return;
      }

      setEmail('');
      setSuccess(`Invitation sent to ${result.data?.invitedEmail}.`);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setError(null);
          setSuccess(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 rounded-[10px] bg-[#eeedf1] px-3.5 text-[13.5px] font-medium text-[#131517] hover:bg-[#e3e2e8] md:h-9 md:min-h-0"
          />
        }
      >
        <CornerUpRight className="size-4 text-[#5c6168]" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Invite a Friend</DialogTitle>
            <DialogDescription className="mt-1">
              Share an invitation to {eventTitle} by email.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                aria-label="Close invite friend dialog"
                className="min-h-11 min-w-11 rounded-lg p-0 text-[#5c6168] md:size-8 md:min-h-0 md:min-w-0"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
          <div>
            <label
              htmlFor={inputId}
              className="block text-sm font-medium text-[#131517]"
            >
              Friend&apos;s Email
            </label>
            <input
              id={inputId}
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              placeholder="friend@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-black/15 bg-white px-3 text-sm text-[#131517] placeholder:text-[#656a72]"
            />
            {error ? (
              <p id={errorId} role="alert" className="mt-1.5 text-xs text-red-700">
                {error}
              </p>
            ) : null}
            {success ? (
              <p role="status" className="mt-1.5 text-xs font-medium text-emerald-700">
                {success}
              </p>
            ) : null}
          </div>

          {invitedEmails.length > 0 ? (
            <div className="rounded-xl bg-[#f3f5f7] px-3 py-2.5">
              <p className="text-xs font-medium text-[#5c6168]">Invited</p>
              <ul className="mt-1 space-y-1 text-xs text-[#131517]">
                {invitedEmails.map((invited) => (
                  <li key={invited} className="truncate">
                    {invited}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11 md:h-9 md:min-h-0"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:h-9 md:min-h-0"
            >
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
