'use client';

import { useState, useTransition } from 'react';
import { Send, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { changeRegistration, inviteFriend } from '@/lib/actions';
import styles from './registration.module.css';

export function ManageRegistration({ going }: { going: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function updateRegistration() {
    setError('');
    startTransition(async () => {
      try {
        await changeRegistration(!going);
        setOpen(false);
      } catch {
        setError('Could not update your registration. Please try again.');
      }
    });
  }

  if (!going) {
    return <div className={styles.restore}><button className={styles.primary} onClick={updateRegistration} disabled={pending}>Register Again</button>{error && <p role="alert">{error}</p>}</div>;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <p className={styles.cancelLine}>No longer able to attend? Notify the host by <DialogTrigger>canceling your registration</DialogTrigger>.</p>
      <DialogContent className={styles.popup}>
        <div className={styles.dialogHeader}><DialogTitle>Cancel your registration?</DialogTitle><DialogClose className={styles.close} aria-label="Close"><X size={18} /></DialogClose></div>
        <p className={styles.detail}>The host will be notified that you can no longer attend.</p>
        <div className={styles.dialogActions}>
          <DialogClose className={styles.secondary}>Keep registration</DialogClose>
          <button className={styles.primary} onClick={updateRegistration} disabled={pending}>Cancel registration</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

export function InviteFriend() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function sendInvite(formData: FormData) {
    setError('');
    startTransition(async () => {
      try {
        await inviteFriend(String(formData.get('email') ?? ''));
        setSent(true);
      } catch {
        setError('Could not send your invitation. Please try again.');
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); setSent(false); setError(''); }}>
      <DialogTrigger className={styles.invite}><Send size={15} /> Invite a Friend</DialogTrigger>
      <DialogContent className={styles.popup}>
        <div className={styles.dialogHeader}><DialogTitle>Invite a Friend</DialogTitle><DialogClose aria-label="Close invitation" className={styles.close}><X size={18} /></DialogClose></div>
        {sent ? <p role="status" className={styles.detail}>Invitation sent.</p> : (
          <form action={sendInvite} className={styles.form}>
            <label htmlFor="friend-email">Email address</label>
            <input type="email" name="email" id="friend-email" placeholder="friend@example.com" required />
            {error && <p role="alert">{error}</p>}
            <button type="submit" className={styles.primary} disabled={pending}>{pending ? 'Sending…' : 'Send invitation'}</button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
