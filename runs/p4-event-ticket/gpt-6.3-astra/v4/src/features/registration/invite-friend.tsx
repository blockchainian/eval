'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Share } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { sendInvitation } from './actions';

export function InviteFriend() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    setSent(false);
    setError(null);
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email');

    startTransition(async () => {
      const failure = await sendInvitation(String(email));
      setError(failure);
      if (!failure) {
        setOpen(false);
        setSent(true);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger disabled={pending} className={buttonVariants({ variant: 'secondary', className: 'max-md:h-11' })}>
        <Share size={16} /> Invite a Friend
      </DialogTrigger>
      {sent && <span className="w-full text-xs" role="status">Invitation sent.</span>}

      <DialogContent>
        <DialogTitle>Invite a Friend</DialogTitle>
        <form onSubmit={invite} noValidate className="mt-4 space-y-4 text-sm">
          <label className="block">
            Email
            <input
              className="mt-1 block h-11 w-full rounded-lg border border-black/20 px-3 text-base"
              name="email"
              type="email"
              required
              aria-invalid={!!error}
            />
          </label>
          {error && <p role="alert" className="text-red-700">{error}</p>}

          <div className="flex justify-end gap-2">
            <DialogClose className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Cancel</DialogClose>
            <Button size="lg" type="submit" disabled={pending}>Send Invite</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
