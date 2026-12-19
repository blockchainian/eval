'use client';

import Image from 'next/image';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { updateEvent } from './actions';
import { Popup } from './popup';

export function RegistrationControl({ going }: { going: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  function submit() {
    start(async () => {
      setError((await updateEvent({ kind: going ? 'cancel' : 'restore' })).error);
    });
  }

  if (!going) {
    return (
      <>
        <Button className="mt-4" disabled={pending} onClick={submit}>
          Register Again
        </Button>
        {error && <p role="alert">{error}</p>}
      </>
    );
  }

  return (
    <Dialog>
      <DialogTrigger className="underline underline-offset-2">
        canceling your registration
      </DialogTrigger>
      <Popup title="Cancel registration?">
        <p>Your ticket will no longer be valid.</p>
        {error && <p role="alert">{error}</p>}
        <div className="mt-5 grid gap-2">
          <Button variant="destructive" onClick={submit} disabled={pending}>
            Cancel Registration
          </Button>
          <DialogClose className="control">Keep Registration</DialogClose>
        </div>
      </Popup>
    </Dialog>
  );
}

export function Wallet() {
  return (
    <Dialog>
      <DialogTrigger className="control icon" aria-label="Apple Wallet">
        <Image src="/images/apple-wallet.svg" width={22} height={18} alt="" />
      </DialogTrigger>
      <Popup title="Apple Wallet">
        <p>This event doesn’t offer a Wallet pass. Use the ticket QR code at check-in.</p>
      </Popup>
    </Dialog>
  );
}
