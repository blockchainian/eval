'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Flag, Mail, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { contactHost, reportEvent } from '@/lib/actions';
import styles from './community.module.css';

export function CommunityDialog({ mode }: { mode: 'contact' | 'report' }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [pending, startTransition] = useTransition();
  const isContact = mode === 'contact';
  const title = isContact ? 'Contact the Host' : 'Report Event';
  const Icon = isContact ? Mail : Flag;

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = String(new FormData(event.currentTarget).get('message') ?? '').trim();
    if (!message) {
      setStatus(isContact ? 'Enter a message.' : 'Enter a reason.');
      return;
    }

    setStatus('');
    startTransition(async () => {
      try {
        await (isContact ? contactHost(message) : reportEvent(message));
        setOpen(false);
        setStatus(isContact ? 'Message sent.' : 'Report submitted.');
      } catch {
        setStatus('Couldn’t send. Please try again.');
      }
    });
  }

  return (
    <div>
      <Dialog open={open} onOpenChange={(next) => {
        setOpen(next);
        setStatus('');
      }}>
        <DialogTrigger className={styles.utility}><Icon size={14} aria-hidden="true" />{title}</DialogTrigger>
        <DialogContent>
          <div className={styles.dialogHeader}>
            <DialogTitle>{title}</DialogTitle>
            <DialogClose aria-label="Close" className={styles.close}><X size={18} /></DialogClose>
          </div>
          <form onSubmit={submitMessage} className={styles.form}>
            <label htmlFor={mode}>{isContact ? 'Message' : 'Reason'}</label>
            <textarea name="message" id={mode} rows={4} required />
            {status && <span role="alert">{status}</span>}
            <button className={styles.submit} disabled={pending}>{isContact ? 'Send Message' : 'Submit Report'}</button>
          </form>
        </DialogContent>
      </Dialog>
      {!open && status && <div role="status" className={styles.summary}>{status}</div>}
    </div>
  );
}
