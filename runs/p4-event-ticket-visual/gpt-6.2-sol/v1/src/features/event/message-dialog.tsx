'use client';

import { Forward } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { contactHost, inviteFriend, submitReport } from '@/features/event/actions';

const messages = {
  invite: {
    title: 'Invite a Friend', label: 'Email', submit: 'Send Invite', success: 'Invitation sent.', save: inviteFriend,
  },
  contact: {
    title: 'Contact the Host', label: 'Message', submit: 'Send Message', success: 'Message sent.', save: contactHost,
  },
  report: {
    title: 'Report Event', label: 'Reason', submit: 'Submit Report', success: 'Report submitted.', save: submitReport,
  },
};

export function MessageDialog({ slug, kind }: { slug: string; kind: keyof typeof messages }) {
  const { title, label, submit, success, save } = messages[kind];
  const isInvite = kind === 'invite';
  const [feedback, setFeedback] = useState<{ error: string | null } | null>(null);
  const [pending, startTransition] = useTransition();

  function send(form: FormData) {
    startTransition(async () => {
      setFeedback(await save(slug, String(form.get('message') ?? '')));
    });
  }

  return (
    <Dialog onOpenChange={(open) => { if (open) { setFeedback(null); } }}>
      <DialogTrigger className={isInvite ? 'event-control invite-control' : 'event-text-control'}>
        {isInvite && <Forward aria-hidden />}
        {title}
      </DialogTrigger>
      <DialogContent className="form-dialog">
        <DialogTitle>{title}</DialogTitle>
        {feedback && !feedback.error ? (
          <>
            <p className="dialog-feedback" role="status">{success}</p>
            <div className="dialog-actions"><DialogClose render={<Button />}>Done</DialogClose></div>
          </>
        ) : (
          <form onSubmit={(event) => {
            event.preventDefault();
            send(new FormData(event.currentTarget));
          }}>
            <label>
              {label}
              {isInvite ? <input name="message" type="email" required /> : <textarea name="message" rows={4} required />}
            </label>
            {feedback?.error && <p className="dialog-error" role="alert">{feedback.error}</p>}
            <div className="dialog-actions">
              <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
              <Button type="submit" disabled={pending}>{submit}</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
