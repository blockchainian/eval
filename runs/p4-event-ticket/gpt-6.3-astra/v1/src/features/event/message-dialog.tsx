'use client';

import { useState, useTransition } from 'react';
import { Share, X } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { sendMessage } from './actions';

const prompts = {
  invite: { title: 'Invite a Friend', label: 'Email address', action: 'Send Invite', success: 'Invitation sent.' },
  contact: { title: 'Contact the Host', label: 'Message', action: 'Send Message', success: 'Message sent.' },
  report: { title: 'Report Event', label: 'Reason', action: 'Submit Report', success: 'Report submitted.' },
};

export function MessageDialog({ kind }: { kind: keyof typeof prompts }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const prompt = prompts[kind];
  const invite = kind === 'invite';
  const field = 'mt-2 block w-full rounded-lg border border-neutral-400 p-3 text-base font-normal';

  function submit(data: FormData) {
    startTransition(async () => {
      const result = await sendMessage(kind, String(data.get('value') ?? ''));
      setError(result.error ?? '');
      setSent(!result.error);
    });
  }

  return (
    <Dialog onOpenChange={open => {
      if (open) {
        setSent(false);
        setError('');
      }
    }}>
      <DialogTrigger className={invite ? buttonVariants({ variant: 'secondary' }) : 'flex items-center hover:text-black hover:underline'}>
        {invite && <Share size={16} />}{prompt.title}
      </DialogTrigger>
      <DialogContent>
        <div className="mb-4 flex items-center justify-between gap-2">
          <DialogTitle>{prompt.title}</DialogTitle>
          <DialogClose aria-label="Close" className="grid size-8 place-items-center rounded-full hover:bg-black/5"><X size={18} /></DialogClose>
        </div>
        {sent ? <p role="status">{prompt.success}</p> : (
          <form onSubmit={event => {
            event.preventDefault();
            submit(new FormData(event.currentTarget));
          }} className="grid gap-4">
            <label className="text-sm font-medium">
              {prompt.label}
              {invite ? <input type="email" required name="value" className={field} />
                : <textarea rows={4} required name="value" className={field} />}
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <Button type="submit" disabled={pending}>{pending ? 'Sending…' : prompt.action}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
