'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Bell, Check, ChevronRight, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { changeReminder } from '@/lib/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import styles from './registration.module.css';

export function ReminderSettings({ readiness }: { readiness: RegistrationReadiness }) {
  const [channel, setChannel] = useOptimistic(readiness.reminderChannel);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  function saveReminder(value: ReminderChannel) {
    setError('');
    startTransition(async () => {
      setChannel(value);
      try {
        await changeReminder(value);
        setOpen(false);
      } catch {
        setError('Could not save your reminder. Please try again.');
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={styles.readiness}>
        <span className={styles.bell}><Bell size={16} /></span>
        <span><strong>{readiness.title}</strong><small>{readiness.summary.replace(readiness.reminderChannel, channel)}</small></span>
        <ChevronRight size={16} />
      </DialogTrigger>
      <DialogContent className={styles.popup}>
        <div className={styles.dialogHeader}><DialogTitle>{readiness.title}</DialogTitle><DialogClose aria-label="Close reminder settings" className={styles.close}><X size={18} /></DialogClose></div>
        <p className={styles.detail}>Choose your reminder channel.</p>
        <div className={styles.options}>
          {(['Email', 'SMS', 'None'] as const).map((value) => (
            <button key={value} onClick={() => saveReminder(value)} disabled={pending} aria-pressed={channel === value}>
              {value}{channel === value && <Check size={16} />}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
