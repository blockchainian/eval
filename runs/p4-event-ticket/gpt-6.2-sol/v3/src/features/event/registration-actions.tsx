'use client';

import { Share2 } from 'lucide-react';
import Image from 'next/image';
import { useState, useTransition, type FormEvent } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { mutateEvent } from './actions';
import { RegistrationDialog } from './registration-dialog';
import styles from './registration.module.css';

export function InviteFriend({ slug }: { slug: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '');
    setError('');

    startTransition(async () => {
      const result = await mutateEvent({ type: 'invite', slug, email });
      if (result.ok) {
        setSent(true);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog onOpenChange={(open) => {
      if (open && !pending) {
        setSent(false);
        setError('');
      }
    }}>
      <DialogTrigger className={buttonVariants({ variant: 'secondary', className: styles.invite })}>
        <Share2 size={16} aria-hidden="true" />
        Invite a Friend
      </DialogTrigger>
      <RegistrationDialog title="Invite a Friend" description="Send an invitation by email.">
        {sent ? (
          <p role="status" className={styles.form}>Invitation sent.</p>
        ) : (
          <form onSubmit={invite} className={styles.form}>
            <label htmlFor="invite-email">Email address</label>
            <input
              id="invite-email"
              type="email"
              name="email"
              autoComplete="email"
              required
            />
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <Button type="submit" disabled={pending} className={styles.tap}>
              {pending ? 'Sending…' : 'Send Invitation'}
            </Button>
          </form>
        )}
      </RegistrationDialog>
    </Dialog>
  );
}

export function CancelRegistration({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function cancel() {
    setError('');
    startTransition(async () => {
      const result = await mutateEvent({ type: 'cancel', slug });
      if (result.ok) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (nextOpen) {
        setError('');
      }
    }}>
      <DialogTrigger className={styles.cancelLink}>canceling your registration</DialogTrigger>
      <RegistrationDialog title="Cancel Registration?" description="The host will be notified, and your ticket will no longer be valid.">
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <div className={styles.dialogActions}>
          <DialogClose className={buttonVariants({ variant: 'secondary', className: styles.tap })}>
            Keep Registration
          </DialogClose>
          <Button variant="destructive" type="button" onClick={cancel} disabled={pending} className={styles.tap}>
            {pending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </RegistrationDialog>
    </Dialog>
  );
}

export function RestoreRegistration({ slug }: { slug: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function restore() {
    setError('');
    startTransition(async () => {
      const result = await mutateEvent({ type: 'restore', slug });
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className={styles.restore}>
      <Button type="button" onClick={restore} disabled={pending} className={styles.tap}>
        {pending ? 'Registering…' : 'Register Again'}
      </Button>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
  );
}

export function AppleWallet() {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Apple Wallet"
        title="Apple Wallet"
        className={buttonVariants({ variant: 'secondary', size: 'icon', className: styles.iconButton })}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={21} height={18} unoptimized />
      </DialogTrigger>
      <RegistrationDialog
        title="Apple Wallet"
        description="An Apple Wallet pass is unavailable for this event. Use the Ticket QR Code to check in."
      />
    </Dialog>
  );
}
